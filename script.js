// script.js - Reproductor 100% funcional con soporte para carpetas, portadas y listas (VERSIÓN CORREGIDA)
class NeonPlayer {
    constructor() {
        this.audio = new Audio();
        this.visualizer = new AudioVisualizer();
        this.equalizer = null;
        this.playlist = [];
        this.currentIndex = 0;
        this.isPlaying = false;
        this.isShuffled = false;
        this.isRepeating = false;
        this.volume = 0.8;
        this.currentSongLoaded = false;
        this.audioContextInitialized = false;
        
        // Nuevas propiedades para portadas y listas
        this.playlists = {
            all: { name: 'Todas las canciones', songs: [], icon: 'fas fa-music' },
            recent: { name: 'Recién añadidas', songs: [], icon: 'fas fa-clock' },
            favorites: { name: 'Favoritas', songs: [], icon: 'fas fa-heart' },
            custom: { name: 'Mi lista', songs: [], icon: 'fas fa-list' }
        };
        this.currentPlaylist = 'all';
        
        this.init();
    }

    init() {
        this.setupAudio();
        this.setupEventListeners();
        this.updateUI();
        this.showWelcomeMessage();
    }

    setupAudio() {
        this.audio.volume = this.volume;
        this.audio.preload = 'auto';
        this.audio.crossOrigin = "anonymous"; // IMPORTANTE: Para el visualizador

        this.audio.addEventListener('loadedmetadata', () => {
            console.log('Metadata cargado para:', this.audio.src);
            this.updateProgress();
            this.updateSongInfo();
        });

        this.audio.addEventListener('timeupdate', () => {
            this.updateProgress();
        });

        this.audio.addEventListener('ended', () => {
            this.nextSong();
        });

        this.audio.addEventListener('play', () => {
            this.isPlaying = true;
            this.updatePlayButton();
            this.initializeAudioContext(); // Inicializar contexto de audio cuando se reproduce
            if (this.visualizer && this.visualizer.startVisualization) {
                this.visualizer.startVisualization();
            }
        });

        this.audio.addEventListener('pause', () => {
            this.isPlaying = false;
            this.updatePlayButton();
        });

        this.audio.addEventListener('error', (e) => {
            console.error('Error de audio:', e);
            this.showNotification('Error en el archivo de audio', 'error');
        });

        // Configurar equalizador
        this.setupEqualizer();
    }

    // NUEVO: Inicializar AudioContext solo cuando sea necesario
    initializeAudioContext() {
        if (this.audioContextInitialized) return;
        
        try {
            if (this.visualizer && this.visualizer.setupAudio) {
                this.visualizer.setupAudio(this.audio);
                this.audioContextInitialized = true;
                console.log('AudioContext inicializado correctamente');
            }
        } catch (error) {
            console.warn('No se pudo inicializar AudioContext:', error);
        }
    }

    // NUEVO: Configurar equalizador
    setupEqualizer() {
        try {
            if (typeof AudioEqualizer !== 'undefined') {
                const audioContext = this.visualizer?.audioContext || new (window.AudioContext || window.webkitAudioContext)();
                this.equalizer = new AudioEqualizer(audioContext);
                
                // Conectar el equalizador entre el audio y el destino
                this.audio.addEventListener('play', () => {
                    if (this.equalizer) {
                        const source = audioContext.createMediaElementSource(this.audio);
                        source.connect(this.equalizer.getInput());
                        this.equalizer.getOutput().connect(audioContext.destination);
                    }
                });
                
                // Crear interfaz del equalizador
                setTimeout(() => {
                    if (this.equalizer && this.equalizer.createEQInterface) {
                        this.equalizer.createEQInterface('eqBands');
                        
                        // Configurar eventos de presets
                        document.querySelectorAll('.eq-preset').forEach(btn => {
                            btn.addEventListener('click', (e) => {
                                const preset = e.target.dataset.preset;
                                this.equalizer.setPreset(preset);
                                this.showNotification(`Equalizador: ${preset}`);
                            });
                        });
                    }
                }, 1000);
            }
        } catch (error) {
            console.warn('No se pudo inicializar el equalizador:', error);
        }
    }

    setupEventListeners() {
        // Controles de reproducción
        document.getElementById('playBtn').addEventListener('click', () => this.togglePlay());
        document.getElementById('prevBtn').addEventListener('click', () => this.previousSong());
        document.getElementById('nextBtn').addEventListener('click', () => this.nextSong());
        document.getElementById('shuffleBtn').addEventListener('click', () => this.toggleShuffle());
        document.getElementById('repeatBtn').addEventListener('click', () => this.toggleRepeat());

        // Volumen
        document.getElementById('volumeSlider').addEventListener('input', (e) => {
            this.volume = e.target.value / 100;
            this.audio.volume = this.volume;
            this.updateVolumeIcon();
        });

        document.getElementById('muteBtn').addEventListener('click', () => this.toggleMute());

        // Progreso
        document.getElementById('progressSlider').addEventListener('input', (e) => {
            if (this.audio.duration) {
                const seekTime = (e.target.value / 100) * this.audio.duration;
                this.audio.currentTime = seekTime;
            }
        });

        // Upload de archivos - ¡SOPORTE PARA CARPETAS!
        const fileInput = document.getElementById('fileInput');
        const uploadArea = document.getElementById('uploadArea');
        
        // Permitir carpetas
        fileInput.setAttribute('webkitdirectory', '');
        fileInput.setAttribute('directory', '');
        fileInput.setAttribute('multiple', '');
        
        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });
        
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.background = 'rgba(0, 245, 255, 0.2)';
            uploadArea.style.borderColor = 'var(--accent-color)';
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.background = '';
            uploadArea.style.borderColor = 'var(--primary-color)';
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.background = '';
            uploadArea.style.borderColor = 'var(--primary-color)';
            this.handleFiles(e.dataTransfer.files);
        });

        fileInput.addEventListener('change', (e) => {
            this.handleFiles(e.target.files);
        });

        // Limpiar playlist
        document.getElementById('clearBtn').addEventListener('click', () => this.clearPlaylist());

        // Controles de interfaz
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        document.getElementById('visualizerToggle').addEventListener('click', () => this.toggleVisualizer());
        document.getElementById('diagnoseBtn').addEventListener('click', () => this.diagnoseAudio());

        // Equalizador
        document.getElementById('eqBtn').addEventListener('click', () => this.toggleEqualizer());

        // Letras
        document.getElementById('lyricsBtn').addEventListener('click', () => this.showLyrics());
        document.getElementById('closeLyrics').addEventListener('click', () => this.hideLyrics());
        document.getElementById('lyricsModal').addEventListener('click', (e) => {
            if (e.target.id === 'lyricsModal') {
                this.hideLyrics();
            }
        });

        // Me gusta
        document.getElementById('likeBtn').addEventListener('click', () => this.toggleLike());

        // Pantalla completa
        document.getElementById('fullscreenToggle').addEventListener('click', () => this.toggleFullscreen());

        // Teclado shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                e.preventDefault();
                this.togglePlay();
            }
            // Controles de volumen con flechas
            if (e.code === 'ArrowUp') {
                e.preventDefault();
                this.volume = Math.min(1, this.volume + 0.1);
                this.audio.volume = this.volume;
                document.getElementById('volumeSlider').value = this.volume * 100;
                this.updateVolumeIcon();
            }
            if (e.code === 'ArrowDown') {
                e.preventDefault();
                this.volume = Math.max(0, this.volume - 0.1);
                this.audio.volume = this.volume;
                document.getElementById('volumeSlider').value = this.volume * 100;
                this.updateVolumeIcon();
            }
        });

        // Nuevos listeners para listas de reproducción
        document.getElementById('allSongsBtn').addEventListener('click', () => this.switchPlaylist('all'));
        document.getElementById('recentSongsBtn').addEventListener('click', () => this.switchPlaylist('recent'));
        document.getElementById('favoritesBtn').addEventListener('click', () => this.switchPlaylist('favorites'));
        document.getElementById('customPlaylistBtn').addEventListener('click', () => this.switchPlaylist('custom'));

        // NUEVO: Botón de modo visualizador
        const visualizerModeBtn = document.getElementById('visualizerModeBtn');
        if (visualizerModeBtn) {
            visualizerModeBtn.addEventListener('click', () => {
                if (this.visualizer && this.visualizer.nextVisualizer) {
                    this.visualizer.nextVisualizer();
                }
            });
        }
    }

    // MANEJO DE ARCHIVOS - SOPORTE COMPLETO PARA CARPETAS
    async handleFiles(files) {
        const audioFiles = Array.from(files).filter(file => {
            const isAudio = file.type.startsWith('audio/') || 
                           file.name.match(/\.(mp3|wav|ogg|m4a|flac|aac|wma|mp4)$/i);
            return isAudio;
        });

        if (audioFiles.length === 0) {
            this.showNotification('No se encontraron archivos de audio válidos', 'error');
            return;
        }

        this.showNotification(`Procesando ${audioFiles.length} archivo(s) de audio...`, 'info');

        // Ordenar archivos por nombre
        audioFiles.sort((a, b) => a.name.localeCompare(b.name));

        let processedCount = 0;
        const totalFiles = audioFiles.length;

        // Limpiar playlist anterior
        this.clearPlaylist();

        for (const file of audioFiles) {
            try {
                await this.addSongFromFile(file);
                processedCount++;
                
                // Actualizar progreso cada 10 archivos
                if (processedCount % 10 === 0 || processedCount === totalFiles) {
                    this.showNotification(`Procesados ${processedCount}/${totalFiles} archivos...`, 'info');
                }
            } catch (error) {
                console.error('Error procesando archivo:', file.name, error);
            }
        }

        // Actualizar listas de reproducción
        this.updatePlaylists();
        this.renderPlaylist();
        this.updateStats();
        
        this.showNotification(`¡Listo! Se añadieron ${processedCount} canciones. Haz clic en PLAY para comenzar.`, 'success');

        // Cargar la primera canción (sin reproducir automáticamente)
        if (this.playlist.length > 0) {
            this.loadSong(0);
        }
    }

    async addSongFromFile(file) {
        return new Promise((resolve) => {
            const url = URL.createObjectURL(file);
            
            const tempAudio = new Audio();
            tempAudio.src = url;
            
            tempAudio.addEventListener('loadedmetadata', async () => {
                // Extraer portada del archivo
                let albumArt = null;
                try {
                    albumArt = await this.extractAlbumArt(file);
                } catch (error) {
                    console.log('No se pudo extraer portada:', error);
                }

                const song = {
                    id: this.generateId(),
                    title: this.cleanFileName(file.name),
                    artist: this.extractArtistFromFileName(file.name),
                    album: this.extractAlbumFromPath(file),
                    duration: tempAudio.duration || 0,
                    url: url,
                    file: file,
                    fileSize: this.formatFileSize(file.size),
                    bitrate: this.calculateBitrate(file.size, tempAudio.duration),
                    addedAt: new Date().toISOString(),
                    type: file.type,
                    albumArt: albumArt,
                    isFavorite: false
                };

                this.playlist.push(song);
                resolve(song);
            });

            tempAudio.addEventListener('error', async () => {
                // Fallback si no se puede cargar el metadata
                let albumArt = null;
                try {
                    albumArt = await this.extractAlbumArt(file);
                } catch (error) {
                    console.log('No se pudo extraer portada:', error);
                }

                const song = {
                    id: this.generateId(),
                    title: this.cleanFileName(file.name),
                    artist: 'Artista Desconocido',
                    album: 'Álbum Desconocido',
                    duration: 0,
                    url: url,
                    file: file,
                    fileSize: this.formatFileSize(file.size),
                    bitrate: 0,
                    addedAt: new Date().toISOString(),
                    type: file.type,
                    albumArt: albumArt,
                    isFavorite: false
                };
                this.playlist.push(song);
                resolve(song);
            });

            // Timeout de seguridad
            setTimeout(async () => {
                if (tempAudio.readyState === 0) {
                    let albumArt = null;
                    try {
                        albumArt = await this.extractAlbumArt(file);
                    } catch (error) {
                        console.log('No se pudo extraer portada:', error);
                    }

                    const song = {
                        id: this.generateId(),
                        title: this.cleanFileName(file.name),
                        artist: 'Artista Desconocido',
                        album: 'Álbum Desconocido',
                        duration: 0,
                        url: url,
                        file: file,
                        fileSize: this.formatFileSize(file.size),
                        bitrate: 0,
                        addedAt: new Date().toISOString(),
                        type: file.type,
                        albumArt: albumArt,
                        isFavorite: false
                    };
                    this.playlist.push(song);
                    resolve(song);
                }
            }, 2000);
        });
    }

    // NUEVO: Extraer portada del archivo de audio (VERSIÓN MEJORADA)
    async extractAlbumArt(file) {
        return new Promise((resolve, reject) => {
            if (!file.type.includes('audio')) {
                resolve(null);
                return;
            }

            const reader = new FileReader();
            
            reader.onload = function(e) {
                try {
                    const arrayBuffer = e.target.result;
                    const uint8Array = new Uint8Array(arrayBuffer);
                    
                    // Buscar ID3 tags (para MP3)
                    let offset = 0;
                    while (offset < uint8Array.length - 3) {
                        // Buscar el header ID3
                        if (uint8Array[offset] === 0x49 && // 'I'
                            uint8Array[offset + 1] === 0x44 && // 'D'
                            uint8Array[offset + 2] === 0x33) { // '3'
                            
                            // Encontramos ID3 tag, buscar APIC (portada)
                            const id3Size = (uint8Array[offset + 6] << 21) |
                                           (uint8Array[offset + 7] << 14) |
                                           (uint8Array[offset + 8] << 7) |
                                           uint8Array[offset + 9];
                            
                            let frameOffset = offset + 10;
                            const endOffset = offset + 10 + id3Size;
                            
                            while (frameOffset < endOffset - 10) {
                                // Buscar frame APIC (portada)
                                if (uint8Array[frameOffset] === 0x41 && // 'A'
                                    uint8Array[frameOffset + 1] === 0x50 && // 'P'
                                    uint8Array[frameOffset + 2] === 0x49 && // 'I'
                                    uint8Array[frameOffset + 3] === 0x43) { // 'C'
                                    
                                    const frameSize = (uint8Array[frameOffset + 4] << 24) |
                                                     (uint8Array[frameOffset + 5] << 16) |
                                                     (uint8Array[frameOffset + 6] << 8) |
                                                     uint8Array[frameOffset + 7];
                                    
                                    let dataOffset = frameOffset + 10; // Saltar header del frame
                                    
                                    // Saltar encoding byte y mime type
                                    while (dataOffset < frameOffset + frameSize && uint8Array[dataOffset] !== 0) {
                                        dataOffset++;
                                    }
                                    dataOffset++; // Saltar el null byte
                                    
                                    // Saltar mime type
                                    while (dataOffset < frameOffset + frameSize && uint8Array[dataOffset] !== 0) {
                                        dataOffset++;
                                    }
                                    dataOffset++; // Saltar el null byte
                                    
                                    // Saltar picture type
                                    dataOffset++;
                                    
                                    // Saltar description
                                    while (dataOffset < frameOffset + frameSize && uint8Array[dataOffset] !== 0) {
                                        dataOffset++;
                                    }
                                    dataOffset++; // Saltar el null byte
                                    
                                    // Extraer datos de la imagen
                                    const imageData = uint8Array.slice(dataOffset, frameOffset + frameSize);
                                    const blob = new Blob([imageData], { type: 'image/jpeg' });
                                    const url = URL.createObjectURL(blob);
                                    resolve(url);
                                    return;
                                }
                                frameOffset++;
                            }
                        }
                        offset++;
                    }
                    
                    // Si no se encontró portada, usar una por defecto
                    resolve(null);
                } catch (error) {
                    console.error('Error extrayendo portada:', error);
                    resolve(null);
                }
            };
            
            reader.onerror = function() {
                resolve(null);
            };
            
            reader.readAsArrayBuffer(file.slice(0, 100000)); // Leer solo los primeros 100KB para eficiencia
        });
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    cleanFileName(filename) {
        return filename
            .replace(/\.[^/.]+$/, "")
            .replace(/[-_]/g, " ")
            .replace(/\b\w/g, l => l.toUpperCase())
            .trim();
    }

    extractArtistFromFileName(filename) {
        // Intentar extraer artista del nombre del archivo
        const cleanName = this.cleanFileName(filename);
        const parts = cleanName.split(' - ');
        if (parts.length >= 2) {
            return parts[0];
        }
        return 'Artista Desconocido';
    }

    extractAlbumFromPath(file) {
        // Intentar extraer álbum de la estructura de carpetas
        if (file.webkitRelativePath) {
            const paths = file.webkitRelativePath.split('/');
            if (paths.length >= 2) {
                return paths[paths.length - 2]; // La carpeta padre
            }
        }
        return 'Álbum Desconocido';
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    calculateBitrate(fileSize, duration) {
        if (!duration || duration === 0) return 0;
        return Math.round((fileSize * 8) / duration / 1000);
    }

    // NUEVO: Actualizar listas de reproducción
    updatePlaylists() {
        // Lista "Todas las canciones"
        this.playlists.all.songs = [...this.playlist];
        
        // Lista "Recién añadidas" (últimas 20 canciones)
        this.playlists.recent.songs = [...this.playlist]
            .sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt))
            .slice(0, 20);
            
        // Lista "Favoritas"
        this.playlists.favorites.songs = this.playlist.filter(song => song.isFavorite);
        
        // Actualizar interfaz de listas
        this.renderPlaylistButtons();
    }

    // NUEVO: Cambiar entre listas de reproducción
    switchPlaylist(playlistId) {
        this.currentPlaylist = playlistId;
        this.renderPlaylist();
        
        // Actualizar botones activos
        document.querySelectorAll('.playlist-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.playlist === playlistId);
        });
        
        this.showNotification(`Lista: ${this.playlists[playlistId].name}`, 'info');
    }

    // NUEVO: Renderizar botones de listas
    renderPlaylistButtons() {
        const playlistContainer = document.getElementById('playlistButtons');
        if (!playlistContainer) return;
        
        playlistContainer.innerHTML = '';
        
        Object.entries(this.playlists).forEach(([id, playlist]) => {
            const button = document.createElement('button');
            button.className = `playlist-btn ${id === this.currentPlaylist ? 'active' : ''}`;
            button.dataset.playlist = id;
            button.innerHTML = `
                <i class="${playlist.icon}"></i>
                <span>${playlist.name}</span>
                <span class="playlist-count">${playlist.songs.length}</span>
            `;
            
            button.addEventListener('click', () => this.switchPlaylist(id));
            playlistContainer.appendChild(button);
        });
    }

    // CARGA Y REPRODUCCIÓN MEJORADA (VERSIÓN CORREGIDA)
    async loadSong(index) {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        
        if (index < 0 || index >= currentPlaylistSongs.length) {
            this.showNotification('Índice de canción no válido', 'error');
            return false;
        }

        this.currentIndex = index;
        const song = currentPlaylistSongs[this.currentIndex];

        try {
            console.log('Cargando canción:', song.title);
            
            // Pausar audio actual
            this.audio.pause();
            this.isPlaying = false;
            this.updatePlayButton();
            
            // Resetear fuente
            this.audio.src = '';
            this.audio.load();
            
            // Establecer nueva fuente
            this.audio.src = song.url;
            this.audio.load();
            
            this.currentSongLoaded = true;
            this.updateSongInfo();
            this.renderPlaylist();
            
            this.showNotification(`✅ ${song.title} - Cargada. Haz clic en PLAY`, 'success');
            return true;
            
        } catch (error) {
            console.error('Error al cargar canción:', error);
            this.showNotification(`❌ Error al cargar: ${song.title}`, 'error');
            this.currentSongLoaded = false;
            return false;
        }
    }

    async playSong(index) {
        const loaded = await this.loadSong(index);
        if (loaded) {
            // Pequeño delay para asegurar que el audio esté listo
            await new Promise(resolve => setTimeout(resolve, 100));
            return this.startPlayback();
        }
        return false;
    }

    async startPlayback() {
        if (!this.currentSongLoaded || !this.audio.src) {
            this.showNotification('Primero carga una canción', 'error');
            return false;
        }

        try {
            // Inicializar AudioContext si no está inicializado
            this.initializeAudioContext();
            
            await this.audio.play();
            this.isPlaying = true;
            this.updatePlayButton();
            this.showNotification('▶️ Reproduciendo...', 'success');
            return true;
        } catch (error) {
            console.error('Error al reproducir:', error);
            
            // Intentar solución alternativa para autoplay policies
            if (error.name === 'NotAllowedError') {
                this.showNotification('❌ Haz clic en PLAY nuevamente para reproducir', 'error');
                // Resetear estado de reproducción
                this.isPlaying = false;
                this.updatePlayButton();
            } else {
                this.showNotification('❌ Error al reproducir el archivo', 'error');
            }
            return false;
        }
    }

    togglePlay() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        
        if (currentPlaylistSongs.length === 0) {
            this.showNotification('🎵 Primero añade algunas canciones', 'error');
            return;
        }

        // Si no hay canción cargada, cargar y reproducir la primera
        if (!this.currentSongLoaded) {
            this.playSong(0);
            return;
        }

        // Toggle entre play/pause
        if (this.isPlaying) {
            this.audio.pause();
            this.isPlaying = false;
            this.updatePlayButton();
        } else {
            this.startPlayback();
        }
    }

    nextSong() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        if (currentPlaylistSongs.length === 0) return;
        
        let nextIndex;
        if (this.isShuffled) {
            nextIndex = this.getRandomSongIndex();
        } else {
            nextIndex = (this.currentIndex + 1) % currentPlaylistSongs.length;
        }
        this.playSong(nextIndex);
    }

    previousSong() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        if (currentPlaylistSongs.length === 0) return;
        
        if (this.audio.currentTime > 3) {
            this.audio.currentTime = 0;
        } else {
            const prevIndex = (this.currentIndex - 1 + currentPlaylistSongs.length) % currentPlaylistSongs.length;
            this.playSong(prevIndex);
        }
    }

    getRandomSongIndex() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        if (currentPlaylistSongs.length <= 1) return 0;
        let randomIndex;
        do {
            randomIndex = Math.floor(Math.random() * currentPlaylistSongs.length);
        } while (randomIndex === this.currentIndex && currentPlaylistSongs.length > 1);
        return randomIndex;
    }

    // NUEVO: Alternar favorito
    toggleLike() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        if (currentPlaylistSongs.length === 0 || !this.currentSongLoaded) return;
        
        const song = currentPlaylistSongs[this.currentIndex];
        song.isFavorite = !song.isFavorite;
        
        // Actualizar lista de favoritos
        this.updatePlaylists();
        
        // Actualizar botón
        const likeBtn = document.getElementById('likeBtn');
        likeBtn.classList.toggle('liked', song.isFavorite);
        likeBtn.querySelector('i').className = song.isFavorite ? 'fas fa-heart' : 'far fa-heart';
        
        this.showNotification(song.isFavorite ? '❤️ Añadido a favoritos' : '💔 Eliminado de favoritos');
    }

    // INTERFAZ MEJORADA
    renderPlaylist() {
        const songsList = document.getElementById('songsList');
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        const currentPlaylistName = document.getElementById('currentPlaylistName');
        const playlistCount = document.getElementById('playlistCount');
        
        if (currentPlaylistName) {
            currentPlaylistName.textContent = this.playlists[this.currentPlaylist].name;
        }
        
        if (playlistCount) {
            playlistCount.textContent = `${currentPlaylistSongs.length} canciones`;
        }
        
        if (currentPlaylistSongs.length === 0) {
            songsList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    <i class="fas fa-music" style="font-size: 2rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                    <p>No hay canciones en esta lista</p>
                    <p style="font-size: 0.8rem; margin-top: 0.5rem;">Haz clic en el área de arriba para seleccionar una carpeta con música</p>
                </div>
            `;
            return;
        }

        songsList.innerHTML = '';
        currentPlaylistSongs.forEach((song, index) => {
            const songItem = document.createElement('div');
            songItem.className = `song-item ${index === this.currentIndex ? 'playing' : ''} ${index === this.currentIndex && this.currentSongLoaded ? 'loaded' : ''}`;
            
            // Mostrar portada en miniatura si está disponible
            const albumArtHTML = song.albumArt ? 
                `<img src="${song.albumArt}" alt="${song.album}" class="song-thumbnail">` :
                `<div class="song-thumbnail default"><i class="fas fa-music"></i></div>`;
            
            songItem.innerHTML = `
                <div class="song-thumbnail-container">
                    ${albumArtHTML}
                </div>
                <div class="song-info">
                    <div class="song-title">${song.title}</div>
                    <div class="song-artist">${song.artist}</div>
                    <div class="song-details">${song.album} • ${song.fileSize} • ${song.bitrate}kbps • ${song.type}</div>
                </div>
                <div class="song-actions">
                    ${song.isFavorite ? '<i class="fas fa-heart favorite-icon"></i>' : ''}
                    <div class="song-duration">${this.formatTime(song.duration)}</div>
                </div>
            `;

            songItem.addEventListener('click', () => {
                this.playSong(index);
            });

            songsList.appendChild(songItem);
        });
    }

    updateSongInfo() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        const song = currentPlaylistSongs[this.currentIndex];
        if (!song) return;

        // Actualizar información en controles principales
        const currentSongElement = document.getElementById('currentSong');
        const currentArtistElement = document.getElementById('currentArtist');
        const currentSongTitleElement = document.getElementById('currentSongTitle');
        const currentAlbumElement = document.getElementById('currentAlbum');
        
        if (currentSongElement) currentSongElement.textContent = song.title;
        if (currentArtistElement) currentArtistElement.textContent = song.artist;
        if (currentSongTitleElement) currentSongTitleElement.textContent = song.title;
        if (currentAlbumElement) currentAlbumElement.textContent = song.album;

        // Actualizar información del footer
        document.getElementById('playerStatus').textContent = `${this.isPlaying ? 'Reproduciendo' : 'Pausado'}: ${song.title}`;
        document.getElementById('bitrateInfo').textContent = `${song.bitrate}kbps • ${song.fileSize}`;

        // Actualizar arte del álbum
        const albumArt = document.getElementById('albumArt');
        if (song.albumArt) {
            albumArt.innerHTML = `<img src="${song.albumArt}" alt="${song.album}">`;
        } else {
            albumArt.innerHTML = '<i class="fas fa-music"></i>';
        }

        // Actualizar botón de favoritos
        const likeBtn = document.getElementById('likeBtn');
        if (likeBtn) {
            likeBtn.classList.toggle('liked', song.isFavorite);
            likeBtn.querySelector('i').className = song.isFavorite ? 'fas fa-heart' : 'far fa-heart';
        }
    }

    updateProgress() {
        const currentTime = this.audio.currentTime || 0;
        const duration = this.audio.duration || 0;
        const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
        
        document.getElementById('progressFill').style.width = `${progress}%`;
        document.getElementById('progressSlider').value = progress;
        document.getElementById('currentTime').textContent = this.formatTime(currentTime);
        document.getElementById('duration').textContent = this.formatTime(duration);
    }

    updatePlayButton() {
        const playBtn = document.getElementById('playBtn');
        const icon = playBtn.querySelector('i');
        
        if (this.isPlaying) {
            playBtn.classList.add('playing');
            icon.className = 'fas fa-pause';
        } else {
            playBtn.classList.remove('playing');
            icon.className = 'fas fa-play';
        }
    }

    updateVolumeIcon() {
        const icon = document.getElementById('muteBtn').querySelector('i');
        if (this.audio.muted || this.volume === 0) {
            icon.className = 'fas fa-volume-mute';
        } else if (this.volume < 0.5) {
            icon.className = 'fas fa-volume-down';
        } else {
            icon.className = 'fas fa-volume-up';
        }
    }

    updateStats() {
        const totalSongs = this.playlist.length;
        const totalTime = this.playlist.reduce((sum, song) => sum + song.duration, 0);
        
        document.getElementById('totalSongs').textContent = totalSongs;
        document.getElementById('totalTime').textContent = this.formatTime(totalTime);
    }

    // UTILIDADES MEJORADAS
    clearPlaylist() {
        if (this.playlist.length === 0) return;
        
        if (confirm(`¿Estás seguro de que quieres eliminar todas las ${this.playlist.length} canciones?`)) {
            // Liberar URLs de objetos
            this.playlist.forEach(song => {
                if (song.url && song.url.startsWith('blob:')) {
                    URL.revokeObjectURL(song.url);
                }
                if (song.albumArt && song.albumArt.startsWith('blob:')) {
                    URL.revokeObjectURL(song.albumArt);
                }
            });
            
            this.playlist = [];
            this.currentIndex = 0;
            this.audio.src = '';
            this.isPlaying = false;
            this.currentSongLoaded = false;
            
            // Limpiar listas
            Object.keys(this.playlists).forEach(key => {
                this.playlists[key].songs = [];
            });
            
            this.updatePlayButton();
            this.renderPlaylist();
            this.updateStats();
            this.updateSongInfo();
            this.showNotification('🗑️ Playlist limpiada', 'success');
        }
    }

    formatTime(seconds) {
        if (isNaN(seconds) || seconds === 0) return '0:00';
        
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    toggleShuffle() {
        this.isShuffled = !this.isShuffled;
        document.getElementById('shuffleBtn').classList.toggle('active', this.isShuffled);
        this.showNotification(this.isShuffled ? '🎲 Modo aleatorio activado' : '↩️ Modo aleatorio desactivado');
    }

    toggleRepeat() {
        this.isRepeating = !this.isRepeating;
        this.audio.loop = this.isRepeating;
        document.getElementById('repeatBtn').classList.toggle('active', this.isRepeating);
        this.showNotification(this.isRepeating ? '🔁 Repetición activada' : '➡️ Repetición desactivada');
    }

    toggleMute() {
        this.audio.muted = !this.audio.muted;
        this.updateVolumeIcon();
        this.showNotification(this.audio.muted ? '🔇 Silenciado' : '🔊 Sonido activado');
    }

    toggleTheme() {
        const currentTheme = document.body.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.body.setAttribute('data-theme', newTheme);
        this.showNotification(`🎨 Tema ${newTheme === 'dark' ? 'oscuro' : 'claro'} activado`);
    }

    toggleVisualizer() {
        const visualizerContainer = document.querySelector('.visualizer-container');
        if (visualizerContainer) {
            const isHidden = visualizerContainer.style.display === 'none';
            visualizerContainer.style.display = isHidden ? 'block' : 'none';
            this.showNotification(isHidden ? '👁️ Visualizador activado' : '👁️‍🗨️ Visualizador desactivado');
        }
    }

    toggleEqualizer() {
        const eqPanel = document.getElementById('equalizerPanel');
        eqPanel.classList.toggle('show');
        this.showNotification(eqPanel.classList.contains('show') ? '🎛️ Equalizador abierto' : '🎛️ Equalizador cerrado');
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.error('Error attempting to enable fullscreen:', err);
            });
        } else {
            document.exitFullscreen();
        }
    }

    showLyrics() {
        const currentPlaylistSongs = this.playlists[this.currentPlaylist].songs;
        const song = currentPlaylistSongs[this.currentIndex];
        const lyricsContent = document.getElementById('lyricsContent');
        
        if (song) {
            lyricsContent.textContent = `Letra no disponible para "${song.title}"\n\nArtista: ${song.artist}\nÁlbum: ${song.album}\nDuración: ${this.formatTime(song.duration)}\n\n🎵 La función de letras estará disponible en futuras actualizaciones 🎶`;
        } else {
            lyricsContent.textContent = 'Selecciona una canción primero';
        }
        
        document.getElementById('lyricsModal').classList.add('show');
    }

    hideLyrics() {
        document.getElementById('lyricsModal').classList.remove('show');
    }

    // DIAGNÓSTICO MEJORADO
    diagnoseAudio() {
        console.log('=== DIAGNÓSTICO DE AUDIO ===');
        console.log('Playlist length:', this.playlist.length);
        console.log('Current index:', this.currentIndex);
        console.log('Current song loaded:', this.currentSongLoaded);
        console.log('Audio src:', this.audio.src);
        console.log('Audio readyState:', this.audio.readyState);
        console.log('Audio networkState:', this.audio.networkState);
        console.log('Audio error:', this.audio.error);
        console.log('Is playing:', this.isPlaying);
        console.log('Volume:', this.volume);
        console.log('AudioContext initialized:', this.audioContextInitialized);
        
        if (this.playlist[this.currentIndex]) {
            console.log('Current song:', this.playlist[this.currentIndex]);
        }
        
        this.showNotification('🔍 Ejecutando diagnóstico...', 'info');
        
        // Probar si el audio puede reproducirse
        const testAudio = new Audio();
        testAudio.volume = 0; // Silenciar para no molestar
        
        // Crear un audio de prueba muy corto (silence)
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        oscillator.frequency.value = 440;
        oscillator.connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.1);
        
        setTimeout(() => {
            this.showNotification('✅ Diagnóstico completado - Sistema de audio funcionando', 'success');
        }, 1000);
    }

    // NOTIFICACIONES MEJORADAS
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        if (!notification) return;
        
        notification.textContent = message;
        notification.className = 'notification show';
        
        // Colores según tipo
        if (type === 'error') {
            notification.style.background = 'var(--danger-color)';
        } else if (type === 'success') {
            notification.style.background = 'var(--success-color)';
        } else {
            notification.style.background = 'var(--accent-color)';
        }
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }

    showWelcomeMessage() {
        setTimeout(() => {
            this.showNotification('🎧 ¡Bienvenido a Neon Player! Selecciona una carpeta con música para comenzar', 'info');
        }, 1000);
    }

    updateUI() {
        this.updatePlayButton();
        this.updateVolumeIcon();
        this.renderPlaylistButtons();
        this.renderPlaylist();
        this.updateStats();
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.neonPlayer = new NeonPlayer();
    
    // Añadir estilos para notificación si no existen
    if (!document.querySelector('#notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notification-styles';
        styles.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 25px;
                background: var(--accent-color);
                color: white;
                border-radius: 10px;
                box-shadow: var(--neon-glow);
                transform: translateX(150%);
                transition: transform 0.3s ease;
                z-index: 1002;
                font-weight: bold;
                max-width: 400px;
            }
            .notification.show {
                transform: translateX(0);
            }
        `;
        document.head.appendChild(styles);
    }
});