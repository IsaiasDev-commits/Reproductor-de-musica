// visualizer.js - Sistema de visualización de audio profesional
class AudioVisualizer {
    constructor() {
        this.canvas = document.getElementById('visualizerCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.bufferLength = null;
        this.isVisualizing = false;
        
        this.visualizers = {
            bars: this.drawBars.bind(this),
            waveform: this.drawWaveform.bind(this),
            circle: this.drawCircle.bind(this),
            particles: this.drawParticles.bind(this),
            spectrum: this.drawSpectrum.bind(this)
        };
        
        this.currentVisualizer = 'bars';
        this.particles = [];
        
        this.init();
    }

    init() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Crear partículas para el visualizador de partículas
        this.createParticles();
        
        // Configurar botón de cambio de visualizador
        this.setupVisualizerControls();
    }

    setupVisualizerControls() {
        const visualizerBtn = document.getElementById('visualizerModeBtn');
        if (visualizerBtn) {
            visualizerBtn.addEventListener('click', () => {
                this.nextVisualizer();
                this.showVisualizerName();
            });
        }
    }

    showVisualizerName() {
        const names = {
            bars: 'Barras',
            waveform: 'Onda',
            circle: 'Círculo',
            particles: 'Partículas',
            spectrum: 'Espectro'
        };
        
        // Mostrar notificación con el nombre del visualizador
        const notification = document.getElementById('notification');
        if (notification) {
            notification.textContent = `Visualizador: ${names[this.currentVisualizer]}`;
            notification.className = 'notification show';
            setTimeout(() => {
                notification.classList.remove('show');
            }, 2000);
        }
    }

    resizeCanvas() {
        this.canvas.width = this.canvas.offsetWidth;
        this.canvas.height = this.canvas.offsetHeight;
    }

    setupAudio(audioElement) {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            
            // Configuración del analizador
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = 0.8;
            
            this.bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(this.bufferLength);
            
            // Conectar el audio al analizador
            const source = this.audioContext.createMediaElementSource(audioElement);
            source.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
        }
    }

    startVisualization() {
        this.isVisualizing = true;
        this.animate();
    }

    stopVisualization() {
        this.isVisualizing = false;
    }

    animate() {
        if (!this.isVisualizing) return;

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (this.analyser) {
            this.analyser.getByteFrequencyData(this.dataArray);
        }

        // Ejecutar el visualizador actual
        this.visualizers[this.currentVisualizer]();

        requestAnimationFrame(() => this.animate());
    }

    // Visualizador de Barras (Clásico)
    drawBars() {
        const barWidth = (this.canvas.width / this.bufferLength) * 2.5;
        let barHeight;
        let x = 0;

        for (let i = 0; i < this.bufferLength; i++) {
            barHeight = (this.dataArray[i] / 255) * this.canvas.height;
            
            // Color basado en la frecuencia
            const hue = (i / this.bufferLength) * 360;
            const saturation = 80 + (this.dataArray[i] / 255) * 20;
            const lightness = 50 + (this.dataArray[i] / 255) * 30;
            
            this.ctx.fillStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
            this.ctx.fillRect(x, this.canvas.height - barHeight, barWidth, barHeight);
            
            x += barWidth + 1;
        }
    }

    // Visualizador de Forma de Onda
    drawWaveform() {
        this.analyser.getByteTimeDomainData(this.dataArray);

        this.ctx.lineWidth = 3;
        this.ctx.strokeStyle = '#00f5ff';
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = '#00f5ff';
        this.ctx.beginPath();

        const sliceWidth = this.canvas.width / this.bufferLength;
        let x = 0;

        for (let i = 0; i < this.bufferLength; i++) {
            const v = this.dataArray[i] / 128.0;
            const y = v * this.canvas.height / 2;

            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }

            x += sliceWidth;
        }

        this.ctx.lineTo(this.canvas.width, this.canvas.height / 2);
        this.ctx.stroke();
        this.ctx.shadowBlur = 0;
    }

    // Visualizador Circular
    drawCircle() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = Math.min(centerX, centerY) * 0.6;

        this.ctx.lineWidth = 2;
        this.ctx.strokeStyle = '#00f5ff';
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = '#00f5ff';

        this.ctx.beginPath();

        for (let i = 0; i < this.bufferLength; i++) {
            const amplitude = (this.dataArray[i] / 255) * radius * 0.5;
            const angle = (i / this.bufferLength) * Math.PI * 2;
            
            const x = centerX + Math.cos(angle) * (radius + amplitude);
            const y = centerY + Math.sin(angle) * (radius + amplitude);

            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }

        this.ctx.closePath();
        this.ctx.stroke();
        this.ctx.shadowBlur = 0;
    }

    // Visualizador de Partículas
    createParticles() {
        this.particles = [];
        const particleCount = 200;

        for (let i = 0; i < particleCount; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                size: Math.random() * 3 + 1,
                speedX: (Math.random() - 0.5) * 2,
                speedY: (Math.random() - 0.5) * 2,
                color: `hsl(${Math.random() * 360}, 70%, 60%)`,
                opacity: Math.random() * 0.5 + 0.2
            });
        }
    }

    drawParticles() {
        // Actualizar y dibujar partículas
        this.particles.forEach(particle => {
            // Mover partícula
            particle.x += particle.speedX;
            particle.y += particle.speedY;

            // Rebote en bordes
            if (particle.x < 0 || particle.x > this.canvas.width) particle.speedX *= -1;
            if (particle.y < 0 || particle.y > this.canvas.height) particle.speedY *= -1;

            // Efecto de audio en el tamaño
            const audioIndex = Math.floor((particle.x / this.canvas.width) * this.bufferLength);
            const audioInfluence = this.dataArray[audioIndex] / 255;
            
            particle.size = Math.random() * 3 + 1 + audioInfluence * 5;
            particle.opacity = 0.2 + audioInfluence * 0.8;

            // Dibujar partícula
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            this.ctx.fillStyle = particle.color.replace(')', `, ${particle.opacity})`).replace('hsl', 'hsla');
            this.ctx.fill();
        });
    }

    // Visualizador de Espectro de Colores
    drawSpectrum() {
        const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, 0);
        
        // Crear gradiente basado en el espectro de audio
        for (let i = 0; i < this.bufferLength; i += 10) {
            const position = i / this.bufferLength;
            const hue = (i / this.bufferLength) * 360;
            const brightness = this.dataArray[i] / 255;
            
            gradient.addColorStop(position, `hsla(${hue}, 80%, 60%, ${brightness})`);
        }

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Añadir patrones de onda
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i < this.bufferLength; i += 4) {
            const x = (i / this.bufferLength) * this.canvas.width;
            const height = (this.dataArray[i] / 255) * this.canvas.height;
            
            this.ctx.beginPath();
            this.ctx.moveTo(x, this.canvas.height / 2 - height / 2);
            this.ctx.lineTo(x, this.canvas.height / 2 + height / 2);
            this.ctx.stroke();
        }
    }

    setVisualizer(type) {
        if (this.visualizers[type]) {
            this.currentVisualizer = type;
            this.showVisualizerName();
        }
    }

    nextVisualizer() {
        const types = Object.keys(this.visualizers);
        const currentIndex = types.indexOf(this.currentVisualizer);
        const nextIndex = (currentIndex + 1) % types.length;
        this.currentVisualizer = types[nextIndex];
        return this.currentVisualizer;
    }

    // Método para cambiar el tamaño del canvas dinámicamente
    setCanvasSize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
        this.resizeCanvas();
    }

    // Método para limpiar el canvas
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Método para obtener el visualizador actual
    getCurrentVisualizer() {
        return this.currentVisualizer;
    }

    // Método para obtener todos los visualizadores disponibles
    getAvailableVisualizers() {
        return Object.keys(this.visualizers);
    }

    // Método para configurar propiedades del visualizador
    setVisualizerProperties(properties) {
        if (properties.particleCount) {
            this.createParticles(properties.particleCount);
        }
    }
}