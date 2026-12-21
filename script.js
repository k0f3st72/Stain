// ═══════════════════════════════════════════════════════
// STAIN — Visual Production Studio
// Interactive JavaScript / Liquid Trace System
// ═══════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────
// PHOTO CAROUSEL — Infinite Curved Gallery
// ───────────────────────────────────────────────────────

class PhotoCarousel {
    constructor() {
        this.track = document.getElementById('carouselTrack');
        this.prevBtn = document.getElementById('carouselPrev');
        this.nextBtn = document.getElementById('carouselNext');

        if (!this.track || !this.prevBtn || !this.nextBtn) return;

        // Photo sources
        this.photos = [
            'images/2026-11-30 16.27.36.jpg',
            'images/photo_2026-11-30_16-25-35_257963.jpg',
            'images/photo_2026-11-30_16-25-35_257964.jpg',
            'images/photo_2026-11-30_16-25-35_257965.jpg',
            'images/photo_2026-11-30_16-25-35_257966.jpg',
            'images/photo_2026-11-30_16-25-35_257967.jpg',
            'images/photo_2026-11-30_16-25-35_257968.jpg'
        ];

        // Carousel state
        this.currentIndex = 0;
        this.slides = [];
        this.isAnimating = false;
        this.autoRotateTimer = null;
        this.autoRotateDelay = 5000;
        this.imagesLoaded = false;

        // Touch/swipe state
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.isDragging = false;
        this.dragStartIndex = 0;
        this.dragOffset = 0;

        this.init();
    }

    async init() {
        // Preload all original images first (non-blocking for rest of page)
        await this.preloadImages();

        // Create slides with eager loading after images are cached
        this.createSlides();
        this.bindEvents();
        this.updateCarousel();
        this.startAutoRotate();

        // Reveal carousel once ready
        this.track.style.opacity = '1';
    }

    preloadImages() {
        // Start preloading immediately — doesn't block page render
        const loadPromises = this.photos.map(src => {
            return new Promise((resolve) => {
                const img = new Image();
                img.src = src;
                // Resolve when loaded or error (don't fail carousel on single image error)
                img.onload = img.onerror = () => resolve();
            });
        });
        return Promise.all(loadPromises);
    }

    createSlides() {
        // Create 3 copies of each photo for infinite loop effect
        // We'll render 7 slides at a time (center + 3 on each side)
        const totalSlides = this.photos.length * 3;
        const centerOffset = this.photos.length;

        for (let i = 0; i < totalSlides; i++) {
            const photoIndex = i % this.photos.length;
            const slide = document.createElement('div');
            slide.className = 'carousel-slide';
            slide.dataset.index = i;
            // Use eager loading (default) — images are already cached from preload
            slide.innerHTML = `<img src="${this.photos[photoIndex]}" alt="">`;
            this.track.appendChild(slide);
            this.slides.push(slide);
        }

        // Set initial position to the middle set
        this.currentIndex = centerOffset;
    }

    bindEvents() {
        // Arrow buttons
        this.prevBtn.addEventListener('click', () => this.navigate(-1));
        this.nextBtn.addEventListener('click', () => this.navigate(1));

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') this.navigate(-1);
            if (e.key === 'ArrowRight') this.navigate(1);
        });

        // Touch/swipe events
        this.track.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: true });
        this.track.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        this.track.addEventListener('touchend', (e) => this.onTouchEnd(e));

        // Mouse drag events (for desktop)
        this.track.addEventListener('mousedown', (e) => this.onDragStart(e));
        window.addEventListener('mousemove', (e) => this.onDragMove(e));
        window.addEventListener('mouseup', () => this.onDragEnd());

        // Pause auto-rotate on hover/interaction
        this.track.addEventListener('mouseenter', () => this.stopAutoRotate());
        this.track.addEventListener('mouseleave', () => this.startAutoRotate());
        this.prevBtn.addEventListener('mouseenter', () => this.stopAutoRotate());
        this.prevBtn.addEventListener('mouseleave', () => this.startAutoRotate());
        this.nextBtn.addEventListener('mouseenter', () => this.stopAutoRotate());
        this.nextBtn.addEventListener('mouseleave', () => this.startAutoRotate());

        // Prevent context menu on track
        this.track.addEventListener('contextmenu', (e) => e.preventDefault());

        // Handle visibility change to pause/resume auto-rotate
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.stopAutoRotate();
            } else {
                this.startAutoRotate();
            }
        });
    }

    navigate(direction) {
        if (this.isAnimating) return;

        this.stopAutoRotate();
        this.currentIndex += direction;
        this.updateCarousel(true);
        this.startAutoRotate();
    }

    updateCarousel(animate = false) {
        const centerIndex = this.currentIndex;
        const numSlides = this.slides.length;
        const photosCount = this.photos.length;
        const visibleCount = 7; // Center + 3 on each side

        // Normalize index to stay within middle range
        if (centerIndex < photosCount) {
            this.currentIndex += photosCount;
        } else if (centerIndex >= photosCount * 2) {
            this.currentIndex -= photosCount;
        }

        this.slides.forEach((slide, i) => {
            // Calculate distance from center
            let distance = i - this.currentIndex;

            // Normalize for infinite loop
            while (distance > photosCount / 2) distance -= photosCount;
            while (distance < -photosCount / 2) distance += photosCount;

            // Only render slides within visible range
            if (Math.abs(distance) <= 3) {
                slide.style.display = 'block';
                this.positionSlide(slide, distance, animate);
            } else {
                slide.style.display = 'none';
            }
        });
    }

    positionSlide(slide, distance, animate) {
        const isCenter = distance === 0;

        // Perspective calculations for curved effect — increased spacing for better readability
        const maxAngle = 35; // Max rotation angle for side slides
        const maxTranslateX = 720; // Max horizontal offset — increased for more space between photos
        const maxTranslateZ = 380; // Max depth offset
        const scaleCenter = 1;
        const scaleSide = 0.58; // Smaller side slides for better separation and perspective
        const opacityCenter = 1;
        const opacitySide = 0.35;

        const absDistance = Math.abs(distance);
        const progress = Math.min(absDistance / 3, 1);

        // Curved perspective transform
        const angle = distance * maxAngle / 3;
        const translateX = distance * maxTranslateX / 3;
        const translateZ = -absDistance * maxTranslateZ / 3;
        const scale = scaleCenter - (scaleCenter - scaleSide) * progress;
        const opacity = opacityCenter - (opacityCenter - opacitySide) * progress;
        const zIndex = 100 - absDistance * 10;

        const transform = `
            translateY(-50%)
            translateX(calc(-50% + ${translateX}px))
            translateZ(${translateZ}px)
            rotateY(${-angle}deg)
            scale(${scale})
        `;

        if (animate) {
            slide.style.transition = 'transform 1.1s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 1.1s ease, z-index 0s';
        } else {
            slide.style.transition = 'none';
        }

        slide.style.transform = transform;
        slide.style.opacity = opacity;
        slide.style.zIndex = zIndex;
        slide.style.transformOrigin = 'center center';
        slide.style.willChange = 'transform, opacity';

        // Update cursor
        if (isCenter) {
            slide.style.cursor = 'grab';
        } else {
            slide.style.cursor = 'default';
        }
    }

    onTouchStart(e) {
        if (this.isAnimating) return;
        this.stopAutoRotate();
        this.isDragging = true;
        this.dragStartIndex = this.currentIndex;
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
        this.dragOffset = 0;
        this.track.style.cursor = 'grabbing';
    }

    onTouchMove(e) {
        if (!this.isDragging) return;
        e.preventDefault();

        const deltaX = e.touches[0].clientX - this.touchStartX;
        const deltaY = Math.abs(e.touches[0].clientY - this.touchStartY);

        // Allow vertical scrolling if vertical movement is dominant
        if (deltaY > Math.abs(deltaX) * 1.5) {
            this.isDragging = false;
            return;
        }

        this.dragOffset = deltaX;
        this.applyDragOffset();
    }

    onTouchEnd(e) {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.track.style.cursor = 'grab';

        const swipeThreshold = 80;
        if (this.dragOffset < -swipeThreshold) {
            this.navigate(1);
        } else if (this.dragOffset > swipeThreshold) {
            this.navigate(-1);
        } else {
            // Snap back
            this.updateCarousel(true);
            this.startAutoRotate();
        }
    }

    onDragStart(e) {
        if (this.isAnimating) return;
        e.preventDefault();
        this.stopAutoRotate();
        this.isDragging = true;
        this.dragStartIndex = this.currentIndex;
        this.touchStartX = e.clientX;
        this.dragOffset = 0;
        this.track.style.cursor = 'grabbing';
        this.track.style.userSelect = 'none';
    }

    onDragMove(e) {
        if (!this.isDragging) return;
        e.preventDefault();

        this.dragOffset = e.clientX - this.touchStartX;
        this.applyDragOffset();
    }

    onDragEnd() {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.track.style.cursor = 'grab';
        this.track.style.userSelect = '';

        const swipeThreshold = 80;
        if (this.dragOffset < -swipeThreshold) {
            this.navigate(1);
        } else if (this.dragOffset > swipeThreshold) {
            this.navigate(-1);
        } else {
            this.updateCarousel(true);
            this.startAutoRotate();
        }
    }

    applyDragOffset() {
        // Visual feedback during drag - shift all slides slightly
        const dragProgress = this.dragOffset / 400; // Normalize drag distance
        const targetIndex = this.dragStartIndex - dragProgress;

        this.slides.forEach((slide, i) => {
            let distance = i - targetIndex;
            const photosCount = this.photos.length;

            while (distance > photosCount / 2) distance -= photosCount;
            while (distance < -photosCount / 2) distance += photosCount;

            if (Math.abs(distance) <= 3) {
                slide.style.display = 'block';
                slide.style.transition = 'none';
                this.positionSlideInstant(slide, distance);
            } else {
                slide.style.display = 'none';
            }
        });
    }

    positionSlideInstant(slide, distance) {
        const maxAngle = 35;
        const maxTranslateX = 720; // Match positionSlide for consistency
        const maxTranslateZ = 380; // Match positionSlide for consistency
        const scaleCenter = 1;
        const scaleSide = 0.58; // Match positionSlide for consistency
        const opacityCenter = 1;
        const opacitySide = 0.35; // Match positionSlide for consistency

        const absDistance = Math.abs(distance);
        const progress = Math.min(absDistance / 3, 1);

        const angle = distance * maxAngle / 3;
        const translateX = distance * maxTranslateX / 3;
        const translateZ = -absDistance * maxTranslateZ / 3;
        const scale = scaleCenter - (scaleCenter - scaleSide) * progress;
        const opacity = opacityCenter - (opacityCenter - opacitySide) * progress;
        const zIndex = 100 - absDistance * 10;

        const transform = `
            translateY(-50%)
            translateX(calc(-50% + ${translateX}px))
            translateZ(${translateZ}px)
            rotateY(${-angle}deg)
            scale(${scale})
        `;

        slide.style.transform = transform;
        slide.style.opacity = opacity;
        slide.style.zIndex = zIndex;
    }

    startAutoRotate() {
        this.stopAutoRotate();
        this.autoRotateTimer = setInterval(() => {
            if (!this.isDragging && !this.isAnimating) {
                this.navigate(1);
            }
        }, this.autoRotateDelay);
    }

    stopAutoRotate() {
        if (this.autoRotateTimer) {
            clearInterval(this.autoRotateTimer);
            this.autoRotateTimer = null;
        }
    }
}

// Initialize when DOM is ready
let photoCarousel;

document.addEventListener('DOMContentLoaded', () => {
    photoCarousel = new PhotoCarousel();
});

// ───────────────────────────────────────────────────────
// LOADING SCREEN
// ───────────────────────────────────────────────────────

const loadingScreen = document.getElementById('loadingScreen');

window.addEventListener('load', () => {
    setTimeout(() => {
        loadingScreen.classList.add('loaded');
        document.body.classList.add('loaded');
    }, 1200);
});

// ───────────────────────────────────────────────────────
// VIDEO BACKGROUND AUTOPLAY — Cloudinary IMG_4302
// ───────────────────────────────────────────────────────

const heroVideo = document.querySelector('.hero-video-bg');

if (heroVideo) {
    // Ensure video plays even if autoplay is blocked
    const playVideo = () => {
        const playPromise = heroVideo.play();

        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    console.log('Hero video playing');
                })
                .catch(error => {
                    console.log('Video autoplay prevented:', error.message);
                    // Graceful fallback - video won't play but site still works
                });
        }
    };

    // Try to play when metadata is loaded
    heroVideo.addEventListener('loadedmetadata', () => {
        console.log('Video metadata loaded');
        playVideo();
    });

    // Try to play when video can start playing
    heroVideo.addEventListener('canplay', () => {
        console.log('Video can play');
        playVideo();
    });

    // Try on user interaction if autoplay was blocked
    const startOnInteraction = () => {
        if (heroVideo.paused) {
            playVideo();
        }
    };

    document.addEventListener('click', startOnInteraction, { once: true });
    document.addEventListener('touchstart', startOnInteraction, { once: true });
    document.addEventListener('scroll', startOnInteraction, { once: true });

    // Log video state for debugging
    heroVideo.addEventListener('loadstart', () => console.log('Video loading started'));
    heroVideo.addEventListener('error', (e) => {
        console.error('Video error:', e);
        if (heroVideo.error) {
            console.error('Video error code:', heroVideo.error.code);
            console.error('Video error message:', heroVideo.error.message);
        }
    });
    heroVideo.addEventListener('stalled', () => console.warn('Video loading stalled'));
    heroVideo.addEventListener('waiting', () => console.log('Video waiting for data'));
    heroVideo.addEventListener('playing', () => console.log('Video is playing'));
}

// ───────────────────────────────────────────────────────
// NAVBAR
// ───────────────────────────────────────────────────────

const navbar = document.querySelector('.navbar');
const burger = document.querySelector('.burger');
const navLinksContainer = document.querySelector('.nav-links');
const navLinks = document.querySelectorAll('.nav-link');

// Scrolled state
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.scrollY;

    if (currentScroll > 100) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }

    lastScroll = currentScroll;
});

// Burger menu toggle
burger.addEventListener('click', () => {
    const isActive = burger.classList.toggle('active');
    navLinksContainer.classList.toggle('active');
    burger.setAttribute('aria-expanded', isActive);
    document.body.style.overflow = isActive ? 'hidden' : '';
});

// Close menu on link click
navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href');
        const targetSection = document.querySelector(targetId);

        if (targetSection) {
            targetSection.scrollIntoView({ behavior: 'smooth' });

            if (navLinksContainer.classList.contains('active')) {
                navLinksContainer.classList.remove('active');
                burger.classList.remove('active');
                burger.setAttribute('aria-expanded', 'false');
                document.body.style.overflow = '';
            }
        }
    });
});

// ───────────────────────────────────────────────────────
// SCROLL SPY (Active Navigation Link)
// ───────────────────────────────────────────────────────

const sections = document.querySelectorAll('section[id]');

function updateActiveLink() {
    const scrollPosition = window.scrollY + 200;

    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.offsetHeight;
        const sectionId = section.getAttribute('id');

        if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
            navLinks.forEach(link => {
                link.classList.remove('active');
                if (link.getAttribute('href') === `#${sectionId}`) {
                    link.classList.add('active');
                }
            });
        }
    });
}

// ───────────────────────────────────────────────────────
// HERO SCROLL EFFECTS
// ───────────────────────────────────────────────────────

const heroLogoContainer = document.querySelector('.hero-logo-container');
const heroContent = document.querySelector('.hero-content');
const scrollIndicator = document.querySelector('.scroll-indicator');

function updateHeroScroll() {
    const scrolled = window.scrollY;
    const heroHeight = window.innerHeight;
    const scrollProgress = Math.min(scrolled / heroHeight, 1);

    if (heroLogoContainer && scrolled < heroHeight) {
        // Logo transforms and fades
        const scale = 1 - (scrollProgress * 0.3);
        const opacity = 1 - (scrollProgress * 0.8);
        const translateY = scrollProgress * 100;

        heroLogoContainer.style.transform = `scale(${scale}) translateY(${translateY}px)`;
        heroLogoContainer.style.opacity = opacity;

        // Content follows
        if (heroContent) {
            heroContent.style.transform = `translateY(${scrollProgress * 50}px)`;
            heroContent.style.opacity = 1 - (scrollProgress * 0.5);
        }
    }

    // Hide scroll indicator
    if (scrollIndicator) {
        scrollIndicator.style.opacity = scrolled > 100 ? '0' : '1';
    }
}

// ───────────────────────────────────────────────────────
// INTERSECTION OBSERVER (Reveal Sections)
// ───────────────────────────────────────────────────────

const revealSections = document.querySelectorAll('.section-reveal');

const revealObserver = new IntersectionObserver(
    (entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
            }
        });
    },
    {
        threshold: 0.1,
        rootMargin: '0px 0px -80px 0px'
    }
);

revealSections.forEach(section => {
    revealObserver.observe(section);
});

// ───────────────────────────────────────────────────────
// WORKS STRIP — Infinite Continuous Scroll
// ───────────────────────────────────────────────────────

class WorksStrip {
    constructor() {
        this.wrapper = document.getElementById('worksStripWrapper');
        this.strip = document.getElementById('worksStrip');
        this.indicator = document.getElementById('stripCenterIndicator');
        this.mobileIndicator = document.querySelector('#works .works-mobile-center');
        this.originalItems = Array.from(this.strip.querySelectorAll('.work-strip-item'));

        // Video player elements
        this.playerWrapper = document.getElementById('worksPlayerWrapper');
        this.playerVideo = document.getElementById('worksPlayerVideo');
        this.playerPlaceholder = document.getElementById('worksPlayerPlaceholder');
        this.playerArtist = document.getElementById('worksPlayerArtist');
        this.playerTrack = document.getElementById('worksPlayerTrack');
        this.playerInfo = document.getElementById('worksPlayerInfo');

        if (!this.wrapper || !this.strip || this.originalItems.length === 0) return;

        // Check if mobile (matches CSS breakpoint at 1024px)
        this.isMobile = window.innerWidth <= 1024;

        // Configuration
        this.baseCount = this.originalItems.length;  // 6 items
        this.copies = this.isMobile ? 1 : 3;         // 1 set on mobile, 3 on desktop
        this.itemCount = this.baseCount * this.copies;
        this.middleSetStart = this.baseCount;         // Index 6 (start of middle set)
        this.middleSetEnd = this.baseCount * 2 - 1;   // Index 11 (end of middle set)
        this.setHeight = this.baseCount * (0 + 24);   // Will be calculated after dimensions

        // Dimensions (calculated on init/resize)
        this.itemHeight = 0;
        this.gap = 24;
        this.stepHeight = 0;
        this.wrapperHeight = 0;
        this.centerOffset = 0;

        // Scroll state — virtual position (unbounded)
        this.virtualScrollPos = 0;
        this.isDragging = false;
        this.animationId = null;
        this.isAnimating = false;

        // Settings
        this.wheelSensitivity = 0.45;
        this.touchSensitivity = 1.0;
        this.momentumDecay = 0.93;
        this.minMomentum = 0.5;
        this.maxMomentum = 40;

        // Touch tracking
        this.touchStartY = 0;
        this.touchStartTime = 0;
        this.touchStartScroll = 0;
        this.lastTouchY = 0;
        this.lastTouchTime = 0;
        this.dragThreshold = 5;
        this.momentum = 0;

        this.lastScrollY = null;
        this.modeEvents = null;
        this.mobileObserver = null;

        // Resize handling
        this.resizeTimeout = null;

        // Items reference (populated after DOM cloning)
        this.items = [];

        // Video player state
        this.currentVideoIndex = -1;
        this.currentVideoSrc = '';
        this.videoLoadPromise = null;

        // Center card tracking (for video sync without snap)
        this.lastCenterIndex = -1;
        this.centerDebounceTimer = null;

        // Fullscreen state (native Fullscreen API)
        this.wasPlaying = false;
        this.wasInFullscreen = false;
        this.savedCurrentTime = 0;
        this.savedVolume = 1;

        this.init();
    }

    init() {
        if (!this.isMobile) {
            this.cloneItemsForLoop();
        }
        this.items = Array.from(this.strip.querySelectorAll('.work-strip-item'));
        this.calculateDimensions();
        this.bindEvents();

        if (!this.isMobile) {
            this.setInitialPosition();
            this.revealItems();
            this.updateScalesAndCenter();
            this.updateVideoForCurrentCenter();
            this.wrapper.classList.add('has-center');
            this.startAnimationLoop();
        } else {
            // Mobile: simple vertical scroll with video sync via scroll events
            this.setupMobileScrollSync();
            this.revealItems();
        }
    }

    cloneItemsForLoop() {
        // Create 2 additional copies (before and after the original middle set)
        // Original items are the middle set (indices 6-11 after cloning)
        const fragmentBefore = document.createDocumentFragment();
        const fragmentAfter = document.createDocumentFragment();

        this.originalItems.forEach((item, index) => {
            // Clone for BEFORE set (prepend)
            const cloneBefore = item.cloneNode(true);
            cloneBefore.dataset.loopIndex = index;
            cloneBefore.dataset.loopSet = 'before';
            fragmentBefore.appendChild(cloneBefore);

            // Clone for AFTER set (append)
            const cloneAfter = item.cloneNode(true);
            cloneAfter.dataset.loopIndex = index;
            cloneAfter.dataset.loopSet = 'after';
            fragmentAfter.appendChild(cloneAfter);
        });

        // Mark original items as middle set
        this.originalItems.forEach((item, index) => {
            item.dataset.loopIndex = index;
            item.dataset.loopSet = 'middle';
        });

        // Prepend before set, append after set
        this.strip.insertBefore(fragmentBefore, this.strip.firstChild);
        this.strip.appendChild(fragmentAfter);
    }

    calculateDimensions() {
        this.wrapper.style.height = 'auto';
        const firstItem = this.items[0];

        this.itemHeight = firstItem.offsetHeight;
        this.gap = 24;

        // Real pitch between items (item height + CSS gap). Falls back to
        // itemHeight + gap when there is only a single item.
        this.stepHeight = this.items.length > 1
            ? this.items[1].offsetTop - firstItem.offsetTop
            : this.itemHeight + this.gap;
        this.setHeight = this.baseCount * this.stepHeight;

        this.wrapperHeight = this.wrapper.clientHeight;
        this.centerOffset = (this.wrapperHeight - this.itemHeight) / 2;

        this.wrapper.style.height = '';
    }

    bindEvents() {
        this.events = new AbortController();
        const { signal } = this.events;
        window.addEventListener('resize', () => this.onResize(), { signal });
        if (!this.isMobile) this.bindDesktopEvents();

        // Fullscreen events — native Fullscreen API on video element
        if (this.playerWrapper) {
            this.playerWrapper.addEventListener('click', () => this.openFullscreen(), { signal });
        }
        // Handle fullscreen change (user exits via browser UI or ESC)
        document.addEventListener('fullscreenchange', () => this.onFullscreenChange(), { signal });
        // ESC key still works natively, but we can keep handler for safety
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && document.fullscreenElement === this.playerVideo) {
                document.exitFullscreen();
            }
        }, { signal });
    }

    bindDesktopEvents() {
        this.modeEvents = new AbortController();
        const { signal } = this.modeEvents;
        this.wrapper.addEventListener('wheel', e => this.onWheel(e), { signal, passive: false });
        this.wrapper.addEventListener('touchstart', e => this.onTouchStart(e), { signal, passive: true });
        this.wrapper.addEventListener('touchmove', e => {
            this.onTouchMove(e);
            if (this.isDragging) e.preventDefault();
        }, { signal, passive: false });
        this.wrapper.addEventListener('touchend', e => this.onTouchEnd(e), { signal, passive: true });
    }

    onWheel(e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();

        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 40;
        else if (e.deltaMode === 2) delta *= 400;

        this.virtualScrollPos += delta * this.wheelSensitivity;
        this.normalizeVirtualPosition();
        // Position will be applied in animation loop
        this.updateScalesAndCenter();

        const momentumBoost = delta * this.wheelSensitivity * 0.15;
        this.momentum = this.clamp(this.momentum + momentumBoost, -this.maxMomentum, this.maxMomentum);
    }

    onTouchStart(e) {
        if (this.isMobile) return; // Mobile uses native scroll
        this.isDragging = true;
        this.touchStartY = e.touches[0].clientY;
        this.touchStartTime = performance.now();
        this.touchStartScroll = this.virtualScrollPos;
        this.lastTouchY = this.touchStartY;
        this.lastTouchTime = this.touchStartTime;
        this.momentum = 0;
    }

    onTouchMove(e) {
        if (this.isMobile || !this.isDragging) return;

        const currentY = e.touches[0].clientY;
        const currentTime = performance.now();

        const deltaY = currentY - this.lastTouchY;
        const deltaTime = currentTime - this.lastTouchTime;

        if (Math.abs(deltaY) > this.dragThreshold) {
            e.preventDefault();

            this.virtualScrollPos -= deltaY * this.touchSensitivity;
            this.normalizeVirtualPosition();
            // Position will be applied in animation loop
            this.updateScalesAndCenter();

            if (deltaTime > 0) {
                const instantVelocity = -deltaY / deltaTime * 16.67;
                this.momentum = instantVelocity * 0.4 + this.momentum * 0.6;
            }
        }

        this.lastTouchY = currentY;
        this.lastTouchTime = currentTime;
    }

    onTouchEnd(e) {
        if (this.isMobile || !this.isDragging) return;
        this.isDragging = false;

        const deltaY = e.changedTouches[0].clientY - this.touchStartY;
        const deltaTime = performance.now() - this.touchStartTime;

        if (Math.abs(deltaY) > 20 && deltaTime < 300) {
            const flickMomentum = -deltaY / deltaTime * 16.67 * 2;
            this.momentum = this.clamp(flickMomentum, -this.maxMomentum, this.maxMomentum);
        }
    }

    onResize() {
        clearTimeout(this.resizeTimeout);
        this.resizeTimeout = setTimeout(() => {
            const wasMobile = this.isMobile;
            this.isMobile = window.innerWidth <= 1024;

            // Handle mobile/desktop switch
            if (wasMobile !== this.isMobile) {
                this.handleModeSwitch(wasMobile);
                return;
            }

            if (this.isMobile) {
                this.measureMobileLoop();
                return;
            }

            const currentCenterScroll = this.virtualScrollPos + this.centerOffset;
            const currentCenterIndex = currentCenterScroll / this.stepHeight;

            this.calculateDimensions();

            const newCenterScroll = currentCenterIndex * this.stepHeight;
            this.virtualScrollPos = newCenterScroll - this.centerOffset;
            this.normalizeVirtualPosition();

            this.applyScroll(false);
            this.updateScalesAndCenter();
        }, 100);
    }

    handleModeSwitch(wasMobile) {
        this.destroyInfiniteScroll();
        if (wasMobile && !this.isMobile) {
            this.bindDesktopEvents();
            // Mobile -> Desktop: initialize infinite scroll
            this.cloneItemsForLoop();
            this.items = Array.from(this.strip.querySelectorAll('.work-strip-item'));
            this.calculateDimensions();
            this.setInitialPosition();
            this.revealItems();
            this.updateScalesAndCenter();
            this.updateVideoForCurrentCenter();
            this.wrapper.classList.add('has-center');
            this.startAnimationLoop();
        } else if (!wasMobile && this.isMobile) {
            this.setupMobileScrollSync();
        }
    }

    destroy() {
        clearTimeout(this.resizeTimeout);
        this.events.abort();
        this.destroyInfiniteScroll();
    }

    destroyInfiniteScroll() {
        this.isAnimating = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.modeEvents?.abort();
        this.mobileObserver?.disconnect();
        this.mobileObserver = null;
        this.isDragging = false;
        this.momentum = 0;
        this.lastCenterIndex = -1;
        this.wrapper.style.removeProperty('--loop-height');
        this.wrapper.style.removeProperty('--loop-gap');
        this.wrapper.style.removeProperty('--extra-scroll');
        this.mobileIndicator.style.removeProperty('--marker-y');
        this.wrapper.scrollTop = 0;
        // Remove cloned items, keep only originals
        this.strip.innerHTML = '';
        this.originalItems.forEach(item => this.strip.appendChild(item));
        this.items = this.originalItems;
        // Reset transforms
        this.strip.style.transform = '';
        this.strip.style.transition = '';
        this.wrapper.classList.remove('has-center');
    }

    setupMobileScrollSync() {
        // Start with work 1 in the centre and real neighbours on both sides.
        this.strip.prepend(...this.originalItems.slice(Math.floor(this.baseCount / 2)));
        this.measureMobileLoop(this.originalItems[0]);

        // Native wheel, touch and momentum all produce the same scroll event.
        this.modeEvents = new AbortController();
        this.wrapper.addEventListener('scroll', () => this.onMobileScroll(), {
            passive: true, signal: this.modeEvents.signal
        });
        this.mobileObserver = new ResizeObserver(() => this.measureMobileLoop());
        this.mobileObserver.observe(this.strip);
    }

    measureMobileLoop(initialItem) {
        if (!this.isMobile) return;
        const gap = parseFloat(getComputedStyle(this.strip).rowGap);
        this.mobilePitch = Math.max(...this.originalItems.map(item => item.offsetHeight)) + gap;
        // Keep a full card outside the viewport even on tall tablets.
        // End the scroll area with the same gap as between two cards.
        this.wrapper.style.setProperty('--loop-gap', gap + 'px');
        const limit = this.strip.offsetHeight - this.mobilePitch;
        this.wrapper.style.setProperty('--loop-height', limit + 'px');
        // Match the projected distance when sizing and rotating the native scroll area.
        this.scrollRatio = Number(getComputedStyle(this.wrapper).getPropertyValue('--works-scroll-ratio')) || 1;
        const height = this.wrapper.clientHeight;
        const travel = this.strip.offsetHeight + gap - height;
        this.wrapper.style.setProperty('--extra-scroll', travel * (this.scrollRatio - 1) + 'px');
        const first = this.originalItems[0];
        const start = Math.round(first.offsetTop + (first.offsetHeight - height) / 2);
        if (initialItem) this.wrapper.scrollTop = start * this.scrollRatio;

        // Find the second visible card in the original opening layout.
        // Reconstruct it on resize without moving the scrolled cards.
        const split = Math.floor(this.baseCount / 2);
        const opening = this.originalItems.slice(split).concat(this.originalItems.slice(0, split));
        let y = (height - first.offsetHeight) / 2;
        for (let i = 0; i < opening.length - split; i++) {
            y -= opening[i].offsetHeight + gap;
        }
        let visible = 0;
        for (const card of opening) {
            y += card.offsetHeight;
            if (y > 0 && ++visible === 2) break;
            y += gap;
        }
        const marker = y + gap / 2;
        this.mobileIndicator.style.setProperty('--marker-y', (marker < height ? marker : height / 2) + 'px');
        this.lastScrollY = null;
        this.onMobileScroll();
    }

    onMobileScroll() {
        if (!this.isMobile) return;
        const { wrapper, strip } = this;
        const top = wrapper.scrollTop / this.scrollRatio;
        if (top === this.lastScrollY) return;

        const range = (wrapper.scrollHeight - wrapper.clientHeight) / this.scrollRatio;
        // Reserve enough room for the next native scroll step. Leave a
        // margin on the opposite side so a reversal cannot hit the edge.
        const delta = this.lastScrollY === null ? 0 : top - this.lastScrollY;
        const spare = Math.max(0, range - this.mobilePitch);
        const buffer = Math.min(this.mobilePitch, spare * 0.8,
            Math.max(spare / 3, Math.abs(delta) * 2));
        const first = strip.firstElementChild;
        const last = strip.lastElementChild;
        const nearStart = delta <= 0 && top <= buffer;
        const nearEnd = delta >= 0 && range - top <= buffer;

        if (nearStart || nearEnd) {
            // Measure a stationary neighbour in layout coordinates (hover
            // transforms must not affect the correction). Move only one node.
            const anchor = nearStart ? first : last;
            const before = anchor.offsetTop;
            if (nearStart) strip.prepend(last);
            else strip.append(first);
            wrapper.scrollTop = this.scrollRatio * (top + anchor.offsetTop - before);
        }

        // Ignore the scroll event generated by the correction itself.
        this.lastScrollY = wrapper.scrollTop / this.scrollRatio;
        const marker = this.mobileIndicator.getBoundingClientRect();
        const center = marker.top + marker.height / 2;
        // The line separates the previous card from the selected one.
        const selected = Array.from(strip.children).find(item => {
            const rect = item.getBoundingClientRect();
            return rect.top + rect.height / 2 >= center;
        });
        if (!selected) return;
        const index = Number(selected.dataset.index);
        if (index !== this.lastCenterIndex) {
            this.lastCenterIndex = index;
            this.updateMobileCenterClass(index);
            this.loadVideoForIndex(index);
        }
    }

    updateMobileCenterClass(activeIndex) {
        this.strip.querySelectorAll('.work-strip-item').forEach((item) => {
            const index = parseInt(item.dataset.index, 10) || 0;
            item.classList.toggle('is-center', index === activeIndex);
        });
    }

    // Map virtual position to middle set range for seamless looping
    // Returns true if position was normalized (jumped), false otherwise
    normalizeVirtualPosition() {
        // middleStart is one step BEFORE first middle item (index 5), so up-scroll wraps to last middle item (index 11)
        // middleEnd is one step AFTER last middle item (index 12), so down-scroll wraps to first middle item (index 6)
        const middleStart = (this.middleSetStart - 1) * this.stepHeight - this.centerOffset;
        const middleEnd = (this.middleSetEnd + 1) * this.stepHeight - this.centerOffset;
        let normalized = false;

        if (this.virtualScrollPos < middleStart) {
            // Scrolled above middle set — jump down by one set height
            this.virtualScrollPos += this.setHeight;
            normalized = true;
        } else if (this.virtualScrollPos > middleEnd) {
            // Scrolled below middle set — jump up by one set height
            this.virtualScrollPos -= this.setHeight;
            normalized = true;
        }
        return normalized;
    }

    startAnimationLoop() {
        if (this.isAnimating) return;
        this.isAnimating = true;
        this.animate();
    }

    animate() {
        if (!this.isAnimating) return;

        // Only apply momentum when NOT dragging
        if (!this.isDragging && Math.abs(this.momentum) > this.minMomentum) {
            this.virtualScrollPos += this.momentum;
            this.momentum *= this.momentumDecay;
            this.normalizeVirtualPosition();
            this.applyScroll(false);
            this.updateScalesAndCenter();
        } else if (this.momentum !== 0) {
            // Momentum just stopped — update video for current center
            this.momentum = 0;
            if (!this.isDragging) {
                this.updateVideoForCurrentCenter();
            }
        }

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    applyScroll(transition = false) {
        const translateY = -this.virtualScrollPos;
        if (transition) {
            this.strip.style.transition = 'transform 0.4s var(--ease-liquid)';
        } else {
            this.strip.style.transition = 'none';
        }
        this.strip.style.transform = `translateY(${translateY}px)`;
    }

    setInitialPosition() {
        // Start at center of middle set (item index 8 or 9)
        const middleCenterIndex = this.middleSetStart + Math.floor(this.baseCount / 2);
        this.virtualScrollPos = middleCenterIndex * this.stepHeight - this.centerOffset;
        this.applyScroll(false);
    }

    revealItems() {
        // Reveal all items with delay from visual center
        const centerIdx = this.middleSetStart + Math.floor(this.baseCount / 2);
        this.items.forEach((item, index) => {
            const distance = Math.abs(index - centerIdx);
            const delay = distance * 120;
            setTimeout(() => {
                item.classList.add('revealed');
            }, delay);
        });
    }

    // Update visual scales and center indicator
    updateScalesAndCenter() {
        const centerScrollPos = this.virtualScrollPos + this.centerOffset;

        this.items.forEach((item, index) => {
            const itemCenterScroll = index * this.stepHeight;
            const distance = Math.abs(itemCenterScroll - centerScrollPos);
            const distanceInSteps = distance / this.stepHeight;

            const baseScale = 1.0;
            const scaleStep = 0.07;
            let scale = baseScale - distanceInSteps * scaleStep;
            scale = Math.max(0.72, Math.min(1.0, scale));

            item.style.setProperty('--item-scale', scale.toFixed(3));
        });

        if (this.indicator) {
            const indicatorTop = centerScrollPos - this.virtualScrollPos + this.itemHeight / 2;
            this.indicator.style.top = `${indicatorTop}px`;
            this.indicator.style.transform = 'translateY(-50%)';
        }

        const centerIndex = Math.round(centerScrollPos / this.stepHeight);
        // Map to base index (0-5) for is-center class
        const baseCenterIndex = ((centerIndex % this.baseCount) + this.baseCount) % this.baseCount;

        this.items.forEach((item, index) => {
            const itemBaseIndex = parseInt(item.dataset.loopIndex, 10) || 0;
            item.classList.toggle('is-center', itemBaseIndex === baseCenterIndex);
        });
    }

    // Update video for current center card (called when momentum stops)
    updateVideoForCurrentCenter() {
        const centerScrollPos = this.virtualScrollPos + this.centerOffset;
        const centerIndex = Math.round(centerScrollPos / this.stepHeight);
        const baseCenterIndex = ((centerIndex % this.baseCount) + this.baseCount) % this.baseCount;

        // Only update if center actually changed
        if (baseCenterIndex !== this.lastCenterIndex) {
            this.lastCenterIndex = baseCenterIndex;
            this.loadVideoForIndex(baseCenterIndex);
        }
    }

    loadVideoForIndex(index) {
        // Find the original item with this index to get video data
        const originalItem = this.originalItems[index];
        if (!originalItem) return;

        const videoSrc = originalItem.dataset.video;
        const artist = originalItem.dataset.artist;
        const track = originalItem.dataset.track;

        // Skip if same video is already loaded
        if (videoSrc === this.currentVideoSrc) {
            this.currentVideoIndex = index;
            return;
        }

        // Replacing src already cancels the previous mobile media request.
        if (this.isMobile) this.playerVideo.pause();
        else this.stopCurrentVideo();

        // Update info
        this.playerArtist.textContent = artist || '';
        this.playerTrack.textContent = track || '';

        // Load new video
        this.currentVideoIndex = index;
        this.currentVideoSrc = videoSrc;

        // Ensure mini-player attributes (in case video element was modified by fullscreen)
        this.playerVideo.controls = false;
        this.playerVideo.muted = true;
        this.playerVideo.setAttribute('playsinline', '');

        // Set up video source
        this.playerVideo.src = videoSrc;
        if (!this.isMobile) this.playerVideo.load();

        // Show loading state
        this.playerWrapper.classList.remove('has-video');
        this.playerVideo.classList.remove('playing');

        // Play when ready
        this.playerVideo.onloadeddata = () => {
            this.playerWrapper.classList.add('has-video');
            this.playerVideo.play().catch(err => {
                console.log('Video play prevented:', err);
            });
        };

        this.playerVideo.oncanplay = () => {
            this.playerVideo.classList.add('playing');
        };

        this.playerVideo.onerror = (e) => {
            console.error('Video load error:', e);
            this.playerWrapper.classList.remove('has-video');
            this.playerVideo.classList.remove('playing');
        };
    }

    stopCurrentVideo() {
        if (this.playerVideo) {
            this.playerVideo.pause();
            this.playerVideo.currentTime = 0;
            this.playerVideo.src = '';
            this.playerVideo.load();
            this.playerVideo.classList.remove('playing');
            this.playerWrapper.classList.remove('has-video');
            this.playerVideo.onloadeddata = null;
            this.playerVideo.oncanplay = null;
            this.playerVideo.onerror = null;
        }
    }

    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    // Open fullscreen mode — native Fullscreen API on video element
    async openFullscreen() {
        if (!this.playerVideo) return;
        if (document.fullscreenElement === this.playerVideo) return;

        // Store current state before entering fullscreen
        this.savedCurrentTime = this.playerVideo.currentTime;
        this.savedVolume = this.playerVideo.volume;
        this.wasPlaying = !this.playerVideo.paused;

        // Enable native controls, unmute, remove playsinline for fullscreen
        this.playerVideo.controls = true;
        this.playerVideo.muted = false;
        this.playerVideo.removeAttribute('playsinline');

        try {
            // Request fullscreen on the video element itself
            await this.playerVideo.requestFullscreen();

            // Ensure playback continues with sound after fullscreen transition
            if (this.wasPlaying) {
                await this.playerVideo.play().catch(err => {
                    console.log('Fullscreen video play prevented:', err);
                });
            }
        } catch (err) {
            console.log('Fullscreen request failed:', err);
            // Restore mini-player state on failure
            this.restoreMiniPlayer();
        }
    }

    // Handle fullscreen change event (enter/exit)
    onFullscreenChange() {
        const isNowFullscreen = document.fullscreenElement === this.playerVideo;

        if (!isNowFullscreen && this.wasInFullscreen) {
            // Exiting fullscreen — restore mini-player state
            this.restoreMiniPlayer();
        }

        this.wasInFullscreen = isNowFullscreen;
    }

    // Restore video to mini-player state
    restoreMiniPlayer() {
        if (!this.playerVideo) return;

        // Disable native controls, mute, add playsinline for mini-player
        this.playerVideo.controls = false;
        this.playerVideo.muted = true;
        this.playerVideo.setAttribute('playsinline', '');

        // Restore playback position and volume
        this.playerVideo.currentTime = this.savedCurrentTime || 0;
        this.playerVideo.volume = this.savedVolume !== undefined ? this.savedVolume : 1;

        // Restore playback state
        if (this.wasPlaying) {
            this.playerVideo.play().catch(err => {
                console.log('Mini-player video play prevented:', err);
            });
        }

        this.wasPlaying = false;
    }
}

// Initialize Works Strip
let worksStrip;
document.addEventListener('DOMContentLoaded', () => {
    worksStrip = new WorksStrip();
});

// ───────────────────────────────────────────────────────
// CONTACT FORM
// ───────────────────────────────────────────────────────

const contactForm = document.getElementById('contactForm');
const successMessage = document.getElementById('successMessage');

if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(contactForm);

        try {
            const response = await fetch(contactForm.action, {
                method: 'POST',
                body: formData,
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (response.ok) {
                // Show success message
                successMessage.classList.add('show');

                // Reset form
                contactForm.reset();

                // Hide success message after 4 seconds
                setTimeout(() => {
                    successMessage.classList.remove('show');
                }, 4000);
            } else {
                // Handle error
                alert('Произошла ошибка при отправке формы. Попробуйте еще раз.');
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Произошла ошибка при отправке формы. Попробуйте еще раз.');
        }
    });
}

// ───────────────────────────────────────────────────────
// SERVICE CARDS INTERACTION
// ───────────────────────────────────────────────────────

const serviceCards = document.querySelectorAll('.service-card');

serviceCards.forEach(card => {
    card.addEventListener('mouseenter', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);
    });
});

// ───────────────────────────────────────────────────────
// PERFORMANCE: Debounce & Throttle
// ───────────────────────────────────────────────────────

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Apply throttle to scroll-heavy functions
const throttledHeroScroll = throttle(updateHeroScroll, 10);
const throttledActiveLink = throttle(updateActiveLink, 100);

window.addEventListener('scroll', () => {
    throttledHeroScroll();
    throttledActiveLink();
});

// ───────────────────────────────────────────────────────
// ACCESSIBILITY: Focus Management
// ───────────────────────────────────────────────────────

// Trap focus in mobile menu when open
const focusableElements = 'a[href], button:not([disabled])';

document.addEventListener('keydown', (e) => {
    if (!navLinksContainer.classList.contains('active')) return;

    if (e.key === 'Escape') {
        navLinksContainer.classList.remove('active');
        burger.classList.remove('active');
        burger.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        burger.focus();
    }

    if (e.key === 'Tab') {
        const focusables = navLinksContainer.querySelectorAll(focusableElements);
        const firstFocusable = focusables[0];
        const lastFocusable = focusables[focusables.length - 1];

        if (e.shiftKey) {
            if (document.activeElement === firstFocusable) {
                lastFocusable.focus();
                e.preventDefault();
            }
        } else {
            if (document.activeElement === lastFocusable) {
                firstFocusable.focus();
                e.preventDefault();
            }
        }
    }
});

// ───────────────────────────────────────────────────────
// PREFERS REDUCED MOTION
// ───────────────────────────────────────────────────────

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (prefersReducedMotion.matches) {
    // Skip loading screen
    if (loadingScreen) {
        loadingScreen.style.display = 'none';
    }
    document.body.classList.add('loaded');
}

// ───────────────────────────────────────────────────────
// INITIALIZE
// ───────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    // Set initial active link
    updateActiveLink();

    // Initial hero scroll state
    updateHeroScroll();

    // Add loaded class
    setTimeout(() => {
        document.body.classList.add('ready');
    }, 100);
});

// ───────────────────────────────────────────────────────
// LIQUID TRACE SYSTEM
// ───────────────────────────────────────────────────────

// Create liquid trace effect on specific interactions
function createLiquidTrace(x, y) {
    const trace = document.createElement('div');
    trace.className = 'liquid-trace';
    trace.style.left = `${x}px`;
    trace.style.top = `${y}px`;
    document.body.appendChild(trace);

    setTimeout(() => {
        trace.style.opacity = '0';
        trace.style.transform = 'scale(2)';
    }, 10);

    setTimeout(() => {
        trace.remove();
    }, 1000);
}

// Add trace on button clicks
const buttons = document.querySelectorAll('.btn');

buttons.forEach(button => {
    button.addEventListener('click', (e) => {
        if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            const rect = button.getBoundingClientRect();
            const x = e.clientX;
            const y = e.clientY;
            createLiquidTrace(x, y);
        }
    });
});

// ───────────────────────────────────────────────────────
// PERFORMANCE: Lazy Load
// ───────────────────────────────────────────────────────

// Future: Add lazy loading for images/videos when real content is added
const lazyObserver = new IntersectionObserver(
    (entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const element = entry.target;

                // Load video if present
                if (element.tagName === 'VIDEO' && element.dataset.src) {
                    element.src = element.dataset.src;
                    element.load();
                }

                // Load image if present
                if (element.tagName === 'IMG' && element.dataset.src) {
                    element.src = element.dataset.src;
                }

                lazyObserver.unobserve(element);
            }
        });
    },
    {
        rootMargin: '200px'
    }
);

// Observe all elements with data-src
document.querySelectorAll('[data-src]').forEach(element => {
    lazyObserver.observe(element);
});

// ───────────────────────────────────────────────────────
// RESIZE HANDLER
// ───────────────────────────────────────────────────────

const resizeHandler = debounce(() => {
    updateHeroScroll();
    updateActiveLink();
}, 250);

window.addEventListener('resize', resizeHandler);

// ───────────────────────────────────────────────────────
// CONSOLE BRANDING
// ───────────────────────────────────────────────────────

console.log('%cSTAIN', 'font-size: 48px; font-weight: bold; color: #fff; text-shadow: 0 0 20px rgba(255,255,255,0.3);');
console.log('%cVisual Production Studio', 'font-size: 14px; color: #999; letter-spacing: 0.1em;');
console.log('%chello@stain.studio', 'font-size: 12px; color: #666; margin-top: 10px;');

// ───────────────────────────────────────────────────────
// WORK PORTFOLIO GALLERY & MODAL PLAYER
// ───────────────────────────────────────────────────────

const workCards = document.querySelectorAll('.work-card');
const workModal = document.getElementById('workModal');
const modalVideo = document.getElementById('modalVideo');
const modalClose = document.querySelector('.work-modal-close');
const modalOverlay = document.querySelector('.work-modal-overlay');

// Hover preview on desktop only
workCards.forEach(card => {
    const preview = card.querySelector('.work-preview');

    if (preview && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        card.addEventListener('mouseenter', () => {
            preview.play().catch(err => console.log('Preview play prevented:', err));
        });

        card.addEventListener('mouseleave', () => {
            preview.pause();
            preview.currentTime = 0;
        });
    }

    // Click to open modal
    card.addEventListener('click', () => {
        const videoSrc = card.getAttribute('data-video');
        if (videoSrc) {
            openWorkModal(videoSrc);
        }
    });
});

// Open work modal
function openWorkModal(videoSrc) {
    // Stop all preview videos
    document.querySelectorAll('.work-preview').forEach(v => {
        v.pause();
        v.currentTime = 0;
    });

    // Set video source and open modal
    const source = modalVideo.querySelector('source');
    source.src = videoSrc;
    modalVideo.load();

    workModal.classList.add('active');
    document.body.classList.add('modal-open');

    // Play video after a short delay for smooth transition
    setTimeout(() => {
        modalVideo.play().catch(err => console.log('Modal video play prevented:', err));
    }, 300);
}

// Close work modal
function closeWorkModal() {
    modalVideo.pause();
    modalVideo.currentTime = 0;
    workModal.classList.remove('active');
    document.body.classList.remove('modal-open');

    // Clear source to stop loading
    setTimeout(() => {
        const source = modalVideo.querySelector('source');
        source.src = '';
        modalVideo.load();
    }, 300);
}

// Close button click
if (modalClose) {
    modalClose.addEventListener('click', closeWorkModal);
}

// Overlay click to close
if (modalOverlay) {
    modalOverlay.addEventListener('click', closeWorkModal);
}

// ESC key to close
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && workModal && workModal.classList.contains('active')) {
        closeWorkModal();
    }
});

// Prevent modal content click from closing
document.querySelector('.work-modal-content')?.addEventListener('click', (e) => {
    e.stopPropagation();
});