'use strict';

/** ============================ Beam Analysis Data Type ============================ */

/**
 * Beam material specification.
 *
 * @param {String} name         Material name
 * @param {Object} properties   Material properties {EI : 0, GA : 0, ....}
 */
class Material {
    constructor(name, properties) {
        this.name = name;
        this.properties = properties;
    }
}

/**
 *
 * @param {Number} primarySpan          Beam primary span length
 * @param {Number} secondarySpan        Beam secondary span length
 * @param {Material} material           Beam material object
 */
class Beam {
    constructor(primarySpan, secondarySpan, material) {
        this.primarySpan = primarySpan;
        this.secondarySpan = secondarySpan;
        this.material = material;
    }
}

/** ============================ Beam Analysis Class ============================ */

class BeamAnalysis {
    constructor() {
        this.options = {
            condition: 'simply-supported'
        };

        this.analyzer = {
            'simply-supported': new BeamAnalysis.analyzer.simplySupported(),
            'two-span-unequal': new BeamAnalysis.analyzer.twoSpanUnequal()
        };
    }
    /**
     *
     * @param {Beam} beam
     * @param {Number} load
     */
    getDeflection(beam, load, condition) {
        var analyzer = this.analyzer[condition];

        if (analyzer) {
            return {
                beam: beam,
                load: load,
                equation: analyzer.getDeflectionEquation(beam, load)
            };
        } else {
            throw new Error('Invalid condition');
        }
    }
    getBendingMoment(beam, load, condition) {
        var analyzer = this.analyzer[condition];

        if (analyzer) {
            return {
                beam: beam,
                load: load,
                equation: analyzer.getBendingMomentEquation(beam, load)
            };
        } else {
            throw new Error('Invalid condition');
        }
    }
    getShearForce(beam, load, condition) {
        var analyzer = this.analyzer[condition];

        if (analyzer) {
            return {
                beam: beam,
                load: load,
                equation: analyzer.getShearForceEquation(beam, load)
            };
        } else {
            throw new Error('Invalid condition');
        }
    }
}

/** ============================ Beam Analysis Analyzer ============================ */

/**
 * Available analyzers for different conditions
 */
BeamAnalysis.analyzer = {};

/**
 * Calculate deflection, bending stress and shear stress for a simply supported beam
 *
 * @param {Beam}   beam   The beam object
 * @param {Number}  load    The applied load
 */
BeamAnalysis.analyzer.simplySupported = class {
    constructor(beam, load) {
        this.beam = beam;
        this.load = load;
    }
    getDeflectionEquation(beam, load) {
        const L = beam.primarySpan;
        const EI = beam.material.properties.EI / Math.pow(1000, 3); // N-mm2 → kN-m2
        const w = load;
        const j2 = beam.material.properties.j2 || 1;
        return function (x) {
            const y = -((w * x) / (24 * EI)) * 
                      (Math.pow(L, 3) - 2 * L * Math.pow(x, 2) + Math.pow(x, 3)) * 
                      j2 * 1000; // hasil dalam mm
            return { x: x, y: y };
        };
    }
    getBendingMomentEquation(beam, load) {
        const L = beam.primarySpan;
        const w = load;
        return function (x) {
            const y = (w * x / 2) * (L - x); // hapus * -1
            return { x: x, y: y };
        };
    }
    getShearForceEquation(beam, load) {
        const L = beam.primarySpan;
        const w = load;
        return function (x) {
            const y = w * (L / 2 - x);
            return { x: x, y: y };
        };
    }
};


/**
 * Calculate deflection, bending stress and shear stress for a beam with two spans of equal condition
 *
 * @param {Beam}   beam   The beam object
 * @param {Number}  load    The applied load
 */
BeamAnalysis.analyzer.twoSpanUnequal = class {
    constructor(beam, load) {
        this.beam = beam;
        this.load = load;
    }

    _getReactions(beam, load) {
        const L1 = beam.primarySpan;
        const L2 = beam.secondarySpan;
        const w = load;

        // Three Moment Equation (Clapeyron), M0=M2=0
        // 6*A1*a1/L1 + 6*A2*b2/L2 = 2*M1*(L1+L2)
        // 6*A*a/L = w*L^3/4 for UDL
        // => w*L1^3/4 + w*L2^3/4 = 2*M1*(L1+L2)
        const M1 = -(w * (Math.pow(L1, 3) + Math.pow(L2, 3))) / (8 * (L1 + L2));

        // Reactions dari free body each span
        // Span 1: R1*L1 + M1 = w*L1^2/2  => R1 = w*L1/2 - M1/L1
        // Span 2: R3*L2 + M1 = w*L2^2/2  => R3 = w*L2/2 - M1/L2
        const R1 = (w * L1) / 2 - M1 / L1;
        const R3 = (w * L2) / 2 - M1 / L2;
        const R2 = w * (L1 + L2) - R1 - R3;

        return { R1, R2, R3, M1 };
    }

    getShearForceEquation(beam, load) {
        const L1 = beam.primarySpan;
        const w = load;
        const { R1, R2 } = this._getReactions(beam, load);

        return function (x) {
            let y;
            if (x <= L1) {
                // Span 1: V = R1 - w*x
                y = R1 - w * x;
            } else {
                // Span 2: V = R1 + R2 - w*x (setelah support tengah)
                y = R1 + R2 - w * x;
            }
            return { x: x, y: y };
        };
    }

    getBendingMomentEquation(beam, load) {
        const L1 = beam.primarySpan;
        const w = load;
        const { R1, R2 } = this._getReactions(beam, load);

        return function (x) {
            let y;
            if (x <= L1) {
                // Span 1
                y = R1 * x - (w * Math.pow(x, 2)) / 2;
            } else {
                // Span 2: tambah kontribusi R2 setelah x=L1
                y = R1 * x - (w * Math.pow(x, 2)) / 2 + R2 * (x - L1);
            }
            return { x: x, y: y };
        };
    }

    getDeflectionEquation(beam, load) {
        const L1 = beam.primarySpan;
        const L2 = beam.secondarySpan;
        const EI = beam.material.properties.EI / Math.pow(1000, 3); // N-mm2 → kN-m2
        const w = load;
        const j2 = beam.material.properties.j2 || 1;
        const { R1, R3, M1 } = this._getReactions(beam, load);

        // Span 1: EI*y'' = M(x) = R1*x - w*x^2/2
        // EI*y' = R1*x^2/2 - w*x^3/6 + C1
        // EI*y  = R1*x^3/6 - w*x^4/24 + C1*x + C2
        // BC: y(0)=0 => C2=0
        // BC: y(L1)=0 => C1 = -R1*L1^2/6 + w*L1^3/24

        const C1 = -(R1 * Math.pow(L1, 2)) / 6 + (w * Math.pow(L1, 3)) / 24;

        // Span 2: koordinat lokal x2 = x - L1, dari support tengah ke ujung kanan
        // EI*y'' = M2(x2) = -M1 + (R3 dari kanan)*x2' ... 
        // Lebih mudah: dari ujung kanan (titik C), koordinat z = L2 - x2
        // EI*y'' = R3*z - w*z^2/2
        // EI*y  = R3*z^3/6 - w*z^4/24 + C3*z  (BC: y(z=0)=0 at right end)
        // BC: y(z=L2)=0 at middle support => C3 = -R3*L2^2/6 + w*L2^3/24

        const C3 = -(R3 * Math.pow(L2, 2)) / 6 + (w * Math.pow(L2, 3)) / 24;

        return function (x) {
            let y;
            if (x <= L1) {
                y = (1 / EI) * (
                    (R1 * Math.pow(x, 3)) / 6 -
                    (w * Math.pow(x, 4)) / 24 +
                    C1 * x
                );
            } else {
                // z = jarak dari ujung kanan
                const z = L1 + L2 - x;
                y = (1 / EI) * (
                    (R3 * Math.pow(z, 3)) / 6 -
                    (w * Math.pow(z, 4)) / 24 +
                    C3 * z
                );
            }
            return { x: x, y: y * j2 * 1000 }; // konversi ke mm
        };
    }
};
