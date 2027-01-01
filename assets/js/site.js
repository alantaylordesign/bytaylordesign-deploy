/**
 * Site scripts. Plain JavaScript, no dependencies and no build step.
 * Loaded with `defer`, so the DOM is ready when this runs.
 */
(() => {
    'use strict';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const duration = (ms) => (reducedMotion.matches ? 0 : ms);

    /* Collapse: mobile menu and process steps
     *
     * <button data-collapse aria-controls="panel-id" aria-expanded="false">
     * <div id="panel-id" class="collapse">
     * ---------------------------------------------------------------------- */
    const EXPANDED = 'process-step-list-entry__main--expanded';

    async function toggleCollapse(button) {
        const panel = document.getElementById(
            button.getAttribute('aria-controls')
        );

        // Ignore clicks while the panel is still moving.
        if (panel.getAnimations().length) {
            return;
        }

        const opening = !panel.classList.contains('show');
        const step = button.closest('.process-step-list-entry__main');
        const label = button.querySelector('.process-step__collapse-btn-label');

        button.setAttribute('aria-expanded', opening);

        if (opening) {
            panel.classList.add('show');
            step?.classList.add(EXPANDED);
            if (label) label.textContent = 'Close';
        }

        const height = ['0px', `${panel.scrollHeight}px`];

        await panel.animate(
            {
                height: opening ? height : height.reverse(),
                overflow: ['hidden', 'hidden'],
            },
            { duration: duration(350), easing: 'ease' }
        ).finished;

        if (!opening) {
            panel.classList.remove('show');
            step?.classList.remove(EXPANDED);
            if (label) label.textContent = 'More Info';
        }
    }

    document.addEventListener('click', ({ target }) => {
        // A closed process step opens when it's clicked anywhere.
        const button =
            target.closest('[data-collapse]') ??
            target
                .closest(`.process-step-list-entry__main:not(.${EXPANDED})`)
                ?.querySelector('[data-collapse]');

        if (button) {
            toggleCollapse(button);
        }

        // Following a link in the open mobile menu closes the menu.
        if (target.closest('.navbar-collapse.show .nav-link')) {
            toggleCollapse(document.getElementById('navbar-toggler--banner'));
        }
    });

    /* Carousel
     *
     * Buttons inside .carousel: data-slide="-1|1" or data-slide-to="index"
     * ---------------------------------------------------------------------- */
    document.querySelectorAll('.carousel').forEach((carousel) => {
        const items = [...carousel.querySelectorAll('.carousel-item')];
        const dots = [...carousel.querySelectorAll('[data-slide-to]')];
        let current = items.findIndex((item) =>
            item.classList.contains('active')
        );
        let moving = false;

        async function show(index, direction = Math.sign(index - current)) {
            const next = (index + items.length) % items.length;

            if (moving || next === current) {
                return;
            }

            const slide = (item, from, to) =>
                item.animate(
                    {
                        transform: [
                            `translateX(${from}%)`,
                            `translateX(${to}%)`,
                        ],
                    },
                    { duration: duration(600), easing: 'ease-in-out' }
                ).finished;

            const previous = current;
            current = next;
            moving = true;

            dots.forEach((dot, i) => {
                dot.classList.toggle('active', i === next);
                dot.setAttribute('aria-current', i === next);
            });

            items[next].classList.add('active');
            await Promise.all([
                slide(items[previous], 0, -100 * direction),
                slide(items[next], 100 * direction, 0),
            ]);
            items[previous].classList.remove('active');
            moving = false;
        }

        const step = (direction) => show(current + direction, direction);

        carousel.addEventListener('click', ({ target }) => {
            const button = target.closest('[data-slide], [data-slide-to]');

            if (button?.dataset.slide) {
                step(Number(button.dataset.slide));
            } else if (button) {
                show(Number(button.dataset.slideTo));
            }
        });

        carousel.addEventListener('keydown', ({ key }) => {
            if (key === 'ArrowLeft') step(-1);
            if (key === 'ArrowRight') step(1);
        });

        let touchX = 0;
        carousel.addEventListener(
            'touchstart',
            (event) => {
                touchX = event.changedTouches[0].clientX;
            },
            { passive: true }
        );
        carousel.addEventListener(
            'touchend',
            (event) => {
                const distance = event.changedTouches[0].clientX - touchX;

                if (Math.abs(distance) > 40) {
                    step(-Math.sign(distance));
                }
            },
            { passive: true }
        );
    });

    /* Sticky header and the contact section's gradient
     * ---------------------------------------------------------------------- */
    const gradients = document.querySelectorAll('.paralax-gradient');
    let scrollFrame = 0;

    function onScroll() {
        scrollFrame = 0;
        document.documentElement.dataset.stickyheader = window.scrollY > 30;

        gradients.forEach((element) => {
            const offset = Math.floor(window.scrollY - element.offsetTop);

            element.style.setProperty(
                '--gradient-stop-first-offset',
                `${Math.max(offset, 1)}px`
            );
        });
    }

    document.addEventListener(
        'scroll',
        () => {
            scrollFrame ||= requestAnimationFrame(onScroll);
        },
        { passive: true }
    );
    onScroll();

    /* Fade sections in and out as they enter and leave the viewport
     * ---------------------------------------------------------------------- */
    const fadeObserver = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
            target.classList.toggle('is-visible', isIntersecting);
        });
    });

    document
        .querySelectorAll('.fade-on-scroll')
        .forEach((element) => fadeObserver.observe(element));

    /* Load every slide of a slideshow just before it comes on screen. Slides wait
     * outside the visible frame, so lazy loading alone would show them blank.
     * The phone or desktop version that's hidden is never downloaded.
     * ---------------------------------------------------------------------- */
    const slideshowObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach(({ target, isIntersecting }) => {
                if (!isIntersecting) return;

                target.querySelectorAll('img').forEach((image) => {
                    image.loading = 'eager';
                });
                slideshowObserver.unobserve(target);
            });
        },
        { rootMargin: '600px' }
    );

    document
        .querySelectorAll('.project-hero-slideshow')
        .forEach((element) => slideshowObserver.observe(element));

    /* Keep the copyright year current
     * ---------------------------------------------------------------------- */
    document.querySelectorAll('[data-year]').forEach((element) => {
        element.textContent = new Date().getFullYear();
    });

    /* Scroll the long project screenshots, only while they're on screen
     * ---------------------------------------------------------------------- */
    const SCROLL_SPEED = 65; // pixels per second
    const SCROLL_PAUSE = 1100; // milliseconds to wait at the top

    document.querySelectorAll('.auto-scroll').forEach((element) => {
        let frame = 0;
        let position = 0;
        let last = 0;
        let resumeAt = 0;
        let returning = false;

        function tick(now) {
            frame = requestAnimationFrame(tick);

            const elapsed = now - last;
            last = now;

            // Wait for the smooth scroll back to the top to finish.
            if (returning) {
                if (element.scrollTop > 0) return;
                returning = false;
                position = 0;
                resumeAt = now + SCROLL_PAUSE;
            }

            if (now < resumeAt) return;

            const end = element.scrollHeight - element.clientHeight;
            position += (SCROLL_SPEED * elapsed) / 1000;

            if (position >= end) {
                returning = true;
                element.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            element.scrollTop = position;
        }

        new IntersectionObserver(([{ isIntersecting }]) => {
            cancelAnimationFrame(frame);

            if (isIntersecting) {
                last = performance.now();
                resumeAt = last + SCROLL_PAUSE;
                frame = requestAnimationFrame(tick);
            }
        }).observe(element);
    });
})();
