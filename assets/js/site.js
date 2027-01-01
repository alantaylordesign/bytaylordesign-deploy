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
     * Below 992px the slides can also be swiped.
     * ---------------------------------------------------------------------- */
    const desktop = window.matchMedia('(min-width: 992px)');

    document.querySelectorAll('.carousel').forEach((carousel) => {
        const items = [...carousel.querySelectorAll('.carousel-item')];
        const dots = [...carousel.querySelectorAll('[data-slide-to]')];
        let current = items.findIndex((item) =>
            item.classList.contains('active')
        );
        let moving = false;
        let drag = null;

        const wrap = (index) => (index + items.length) % items.length;

        // Positions are percentages of the slide's width.
        const place = (item, x) => {
            item.style.transform = x === null ? '' : `translateX(${x}%)`;
        };

        const slide = (item, from, to, options) => {
            place(item, null);

            return item.animate(
                {
                    transform: [`translateX(${from}%)`, `translateX(${to}%)`],
                },
                options
            ).finished;
        };

        // Move to the slide at `index`, or back to the current one if `cancel`
        // is set. `offset` is how far the current slide was already dragged.
        async function show(
            index,
            direction = Math.sign(index - current),
            { offset = 0, cancel = false, ms = 600, easing = 'ease-in-out' } = {}
        ) {
            const next = wrap(index);

            if (moving || next === current) {
                return;
            }

            const from = items[current];
            const to = items[next];
            const end = cancel ? 0 : -100 * direction;
            const options = { duration: duration(ms), easing };

            moving = true;

            if (!cancel) {
                current = next;
                dots.forEach((dot, i) => {
                    dot.classList.toggle('active', i === next);
                    dot.setAttribute('aria-current', i === next);
                });
            }

            to.classList.add('active');
            await Promise.all([
                slide(from, offset, end, options),
                slide(
                    to,
                    offset + 100 * direction,
                    end + 100 * direction,
                    options
                ),
            ]);
            (cancel ? to : from).classList.remove('active');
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

        // Swiping. Vertical swipes still scroll the page (see touch-action).
        carousel.addEventListener('pointerdown', (event) => {
            if (
                desktop.matches ||
                moving ||
                !event.isPrimary ||
                event.button !== 0 ||
                items.length < 2
            ) {
                return;
            }

            drag = { x: event.clientX, time: event.timeStamp, active: false };
        });

        carousel.addEventListener('pointermove', (event) => {
            if (!drag) return;

            const distance = event.clientX - drag.x;

            if (!drag.active) {
                if (Math.abs(distance) < 8) return;

                drag.active = true;
                drag.width = items[current].offsetWidth;
                carousel.setPointerCapture(event.pointerId);
            }

            const direction = distance < 0 ? 1 : -1;
            const next = wrap(current + direction);

            drag.direction = direction;
            drag.offset = Math.max(
                -100,
                Math.min(100, (distance / drag.width) * 100)
            );

            items.forEach((item, i) => {
                item.classList.toggle('active', i === current || i === next);
            });
            place(items[current], drag.offset);
            place(items[next], drag.offset + 100 * direction);
        });

        const endDrag = (event) => {
            const swipe = drag;
            drag = null;

            if (!swipe?.active) return;

            // Change slides after a quick flick or a long enough drag.
            const distance = (Math.abs(swipe.offset) / 100) * swipe.width;
            const flick = distance > 15 && event.timeStamp - swipe.time < 300;
            const far = Math.abs(swipe.offset) > 25;

            show(current + swipe.direction, swipe.direction, {
                offset: swipe.offset,
                cancel: event.type === 'pointercancel' || !(far || flick),
                ms: 300,
                easing: 'ease-out',
            });
        };

        carousel.addEventListener('pointerup', endDrag);
        carousel.addEventListener('pointercancel', endDrag);

        // Stop the browser from dragging the image itself.
        carousel.addEventListener('dragstart', (event) => {
            event.preventDefault();
        });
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

    /* Load every slide of a slideshow or carousel just before it comes on screen.
     * Waiting slides are hidden, so lazy loading alone would show them blank.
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
        .querySelectorAll('.project-hero-slideshow, .carousel')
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
