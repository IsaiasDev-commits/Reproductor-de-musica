// equalizer.js - Equalizador de 10 bandas profesional (VERSIÓN CORREGIDA)
class AudioEqualizer {
    constructor(audioContext) {
        this.audioContext = audioContext;
        this.filters = [];
        this.gains = [];
        this.bands = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];
        this.presets = {
            flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            rock: [4, 3, 2, 1, 0, -1, 1, 2, 3, 2],
            pop: [2, 3, 4, 2, 0, -1, 0, 1, 2, 1],
            jazz: [3, 2, 1, 0, 1, 2, 3, 2, 1, 0],
            classical: [2, 1, 0, -1, 0, 1, 2, 3, 2, 1],
            bass: [8, 6, 4, 2, 0, -2, -3, -4, -4, -4],
            vocal: [-2, -1, 0, 2, 3, 2, 0, -1, -2, -3],
            electronic: [4, 5, 4, 2, 0, 2, 4, 5, 4, 3],
            acoustic: [2, 3, 2, 1, 0, 1, 2, 1, 0, -1]
        };
        
        this.init();
    }

    init() {
        // Crear filtros para cada banda
        this.bands.forEach(frequency => {
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'peaking';
            filter.frequency.value = frequency;
            filter.Q.value = 1;
            filter.gain.value = 0;

            this.filters.push(filter);
        });

        // Conectar los filtros en cadena
        this.connectFilters();
    }

    connectFilters() {
        for (let i = 0; i < this.filters.length - 1; i++) {
            this.filters[i].connect(this.filters[i + 1]);
        }
    }

    getInput() {
        return this.filters[0];
    }

    getOutput() {
        return this.filters[this.filters.length - 1];
    }

    setGain(bandIndex, gainValue) {
        if (this.filters[bandIndex]) {
            // Asegurarse de que el valor esté en el rango permitido
            const clampedGain = Math.max(-12, Math.min(12, gainValue));
            this.filters[bandIndex].gain.value = clampedGain;
            
            // Actualizar interfaz si existe
            const slider = document.getElementById(`eq-band-${bandIndex}`);
            if (slider) {
                slider.value = clampedGain;
                
                // Actualizar etiqueta de valor
                const valueLabel = slider.parentElement.querySelector('.eq-value');
                if (valueLabel) {
                    valueLabel.textContent = `${clampedGain > 0 ? '+' : ''}${clampedGain}dB`;
                }
            }
        }
    }

    setPreset(presetName) {
        const preset = this.presets[presetName];
        if (preset) {
            preset.forEach((gain, index) => {
                this.setGain(index, gain);
            });
            
            // Actualizar botones de preset
            document.querySelectorAll('.eq-preset').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.preset === presetName);
            });
        }
    }

    reset() {
        this.bands.forEach((_, index) => {
            this.setGain(index, 0);
        });
    }

    createEQInterface(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';

        this.bands.forEach((frequency, index) => {
            const bandDiv = document.createElement('div');
            bandDiv.className = 'eq-band';
            
            // Valor dB
            const valueLabel = document.createElement('div');
            valueLabel.className = 'eq-value';
            valueLabel.textContent = '0dB';
            valueLabel.style.cssText = `
                font-size: 0.7rem;
                color: var(--text-secondary);
                margin-bottom: 0.5rem;
            `;
            
            // Slider vertical
            const slider = document.createElement('input');
            slider.type = 'range';
            slider.className = 'eq-slider';
            slider.id = `eq-band-${index}`;
            slider.min = -12;
            slider.max = 12;
            slider.value = 0;
            slider.step = 0.5;
            
            // Estilos para slider vertical
            slider.style.cssText = `
                writing-mode: bt-lr;
                -webkit-appearance: slider-vertical;
                width: 8px;
                height: 120px;
                background: rgba(255, 255, 255, 0.1);
                border-radius: 4px;
                outline: none;
                cursor: pointer;
            `;
            
            // Frecuencia
            const label = document.createElement('label');
            label.textContent = this.formatFrequency(frequency);
            label.style.cssText = `
                font-size: 0.8rem;
                color: var(--text-secondary);
                margin-top: 0.5rem;
            `;
            
            // Evento del slider
            slider.addEventListener('input', (e) => {
                const gainValue = parseFloat(e.target.value);
                this.setGain(index, gainValue);
                
                // Actualizar etiqueta de valor
                valueLabel.textContent = `${gainValue > 0 ? '+' : ''}${gainValue}dB`;
                valueLabel.style.color = gainValue !== 0 ? 'var(--primary-color)' : 'var(--text-secondary)';
            });

            bandDiv.appendChild(valueLabel);
            bandDiv.appendChild(slider);
            bandDiv.appendChild(label);
            container.appendChild(bandDiv);
        });
    }

    formatFrequency(freq) {
        if (freq < 1000) {
            return freq + 'Hz';
        } else {
            return (freq / 1000).toFixed(1) + 'kHz';
        }
    }

    // Método simplificado para análisis de respuesta en frecuencia
    getFrequencyResponse() {
        // Esta es una implementación simplificada para demostración
        // En una aplicación real, necesitarías usar la API de AnalyserNode
        const response = [];
        const frequencies = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
        
        frequencies.forEach((freq, index) => {
            // Simular respuesta basada en los ajustes actuales
            const currentGain = this.filters[index] ? this.filters[index].gain.value : 0;
            response.push({
                frequency: freq,
                magnitude: currentGain
            });
        });
        
        return response;
    }

    // Método para obtener el estado actual del EQ
    getCurrentSettings() {
        const settings = {};
        this.bands.forEach((freq, index) => {
            settings[this.formatFrequency(freq)] = this.filters[index].gain.value;
        });
        return settings;
    }

    // Método para cargar configuraciones personalizadas
    loadCustomSettings(settings) {
        Object.keys(settings).forEach((freqKey, index) => {
            if (index < this.filters.length) {
                this.setGain(index, settings[freqKey]);
            }
        });
    }
}