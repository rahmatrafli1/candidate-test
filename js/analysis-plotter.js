'use strict';

class AnalysisPlotter {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.chart = null;
    }

    /**
     * Generate data points dari equation function
     */
    _generatePoints(beam, equation, condition) {
        const L1 = beam.primarySpan;
        const L2 = beam.secondarySpan || 0;
        const totalL = condition === 'two-span-unequal' ? L1 + L2 : L1;

        const points = [];
        const steps = 100;

        // Untuk two-span-unequal, tambahkan titik diskontinuitas di L1
        if (condition === 'two-span-unequal') {
            for (let i = 0; i <= steps; i++) {
                const x = (i / steps) * totalL;
                // Hindari tepat di L1 untuk shear force discontinuity
                if (Math.abs(x - L1) < 0.001) {
                    // Tambahkan titik kiri L1
                    const ptLeft = equation(L1 - 0.0001);
                    points.push({ x: ptLeft.x, y: ptLeft.y });
                    // Tambahkan titik kanan L1
                    const ptRight = equation(L1 + 0.0001);
                    points.push({ x: ptRight.x, y: ptRight.y });
                } else {
                    const pt = equation(x);
                    points.push({ x: pt.x, y: pt.y });
                }
            }
        } else {
            for (let i = 0; i <= steps; i++) {
                const x = (i / steps) * totalL;
                const pt = equation(x);
                points.push({ x: pt.x, y: pt.y });
            }
        }

        return points;
    }

    _getTitle(canvasId) {
        if (canvasId.includes('deflection')) return 'Deflection Diagram (mm)';
        if (canvasId.includes('shear')) return 'Shear Force Diagram (V* kN)';
        if (canvasId.includes('bending')) return 'Bending Moment Diagram (M* kN-m)';
        return 'Diagram';
    }

    plot(data) {
        const beam = data.beam;
        const equation = data.equation;
        const condition = beam.secondarySpan ? 'two-span-unequal' : 'simply-supported';

        const points = this._generatePoints(beam, equation, condition);

        // Destroy chart sebelumnya jika ada
        if (this.chart) {
            this.chart.destroy();
        }

        const title = this._getTitle(this.canvas.id);

        this.chart = new Chart(this.canvas, {
            type: 'line',
            data: {
                datasets: [{
                    label: title,
                    data: points,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.1)',
                    borderWidth: 2,
                    pointRadius: 2,
                    fill: true,
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    title: {
                        display: true,
                        text: title,
                        font: { size: 16 }
                    },
                    legend: { display: false }
                },
                scales: {
                    x: {
                        type: 'linear',
                        title: {
                            display: true,
                            text: 'x (m)'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Value'
                        }
                    }
                }
            }
        });
    }
}