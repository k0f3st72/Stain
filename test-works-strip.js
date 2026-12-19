const { chromium } = require('playwright');
const fs = require('fs');

async function testWorksStrip() {
    const browser = await chromium.launch({ headless: false, slowMo: 100 });
    const context = await browser.newContext();
    const page = await context.newPage();

    const results = {
        desktop: {},
        mobile: {},
        screenshots: []
    };

    // Helper to take screenshot
    async function screenshot(name) {
        const path = `/Users/k0f3st72/Stain/screenshots/${name}.png`;
        await page.screenshot({ path, fullPage: true });
        results.screenshots.push(path);
        console.log(`📸 Screenshot: ${path}`);
    }

    // Helper to scroll to works section
    async function scrollToWorks() {
        await page.evaluate(() => {
            const worksSection = document.getElementById('works');
            if (worksSection) {
                worksSection.scrollIntoView({ behavior: 'smooth' });
            }
        });
        await page.waitForTimeout(1000);
    }

    // ============ DESKTOP TESTS (1200px+) ============
    console.log('\n=== DESKTOP TESTS (1200px+) ===');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000); // Wait for loading screen and animations

    await scrollToWorks();
    await page.waitForTimeout(500);

    // Test 1: Check if Works Strip elements exist
    const stripExists = await page.evaluate(() => {
        const wrapper = document.getElementById('worksStripWrapper');
        const strip = document.getElementById('worksStrip');
        const indicator = document.getElementById('stripCenterIndicator');
        const items = document.querySelectorAll('.work-strip-item');
        return {
            wrapper: !!wrapper,
            strip: !!strip,
            indicator: !!indicator,
            itemCount: items.length
        };
    });
    console.log('Works Strip elements:', stripExists);
    results.desktop.elements = stripExists;

    // Test 2: Mouse wheel scroll - continuous smooth scrolling
    console.log('\n--- Test: Mouse wheel continuous scrolling ---');
    const wheelResult = await page.evaluate(() => {
        return new Promise((resolve) => {
            const wrapper = document.getElementById('worksStripWrapper');
            const strip = document.getElementById('worksStrip');
            const indicator = document.getElementById('stripCenterIndicator');

            if (!wrapper || !strip) {
                resolve({ error: 'Elements not found' });
                return;
            }

            const initialTransform = strip.style.transform;
            let frames = 0;
            let positions = [];
            let velocities = [];

            // Dispatch wheel events to simulate scrolling
            const wheelEvent = new WheelEvent('wheel', {
                deltaY: 100,
                deltaMode: WheelEvent.DOM_DELTA_PIXEL,
                bubbles: true,
                cancelable: true
            });

            // Track position during animation
            const trackPosition = () => {
                const transform = strip.style.transform;
                const match = transform.match(/translateY\(([-\d.]+)px\)/);
                const pos = match ? parseFloat(match[1]) : 0;
                positions.push(pos);

                // Calculate velocity
                if (positions.length > 1) {
                    velocities.push(positions[positions.length - 1] - positions[positions.length - 2]);
                }

                frames++;
                if (frames < 120) { // Track for ~2 seconds at 60fps
                    requestAnimationFrame(trackPosition);
                } else {
                    resolve({
                        initialTransform,
                        finalTransform: strip.style.transform,
                        frames,
                        positions: positions.slice(0, 10), // First 10 frames
                        maxVelocity: Math.max(...velocities.map(Math.abs)),
                        avgVelocity: velocities.reduce((a, b) => a + Math.abs(b), 0) / velocities.length || 0,
                        indicatorFinalTop: indicator ? indicator.style.top : 'N/A'
                    });
                }
            };

            // Start tracking
            trackPosition();

            // Fire multiple wheel events quickly to simulate fast scrolling
            for (let i = 0; i < 5; i++) {
                setTimeout(() => wrapper.dispatchEvent(wheelEvent), i * 50);
            }
        });
    });
    console.log('Wheel scroll result:', JSON.stringify(wheelResult, null, 2));
    results.desktop.wheelScroll = wheelResult;

    await page.waitForTimeout(1000);
    await screenshot('desktop-after-wheel');

    // Test 3: Dynamic scaling - check if items scale based on distance to center
    console.log('\n--- Test: Dynamic scaling ---');
    const scalingResult = await page.evaluate(() => {
        const items = document.querySelectorAll('.work-strip-item');
        const wrapper = document.getElementById('worksStripWrapper');
        const strip = document.getElementById('worksStrip');

        if (!wrapper || !strip || items.length === 0) {
            return { error: 'Elements not found' };
        }

        // Get initial scales
        const initialScales = Array.from(items).map((item, i) => ({
            index: i,
            scale: item.style.getPropertyValue('--item-scale'),
            transform: item.style.transform,
            classList: Array.from(item.classList)
        }));

        // Scroll a bit
        const wheelEvent = new WheelEvent('wheel', {
            deltaY: 300,
            deltaMode: WheelEvent.DOM_DELTA_PIXEL,
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(wheelEvent);

        // Wait for animation
        return new Promise((resolve) => {
            setTimeout(() => {
                const afterScales = Array.from(items).map((item, i) => ({
                    index: i,
                    scale: item.style.getPropertyValue('--item-scale'),
                    transform: item.style.transform,
                    classList: Array.from(item.classList)
                }));
                resolve({ initialScales, afterScales });
            }, 500);
        });
    });
    console.log('Scaling result:', JSON.stringify(scalingResult, null, 2));
    results.desktop.scaling = scalingResult;

    // Test 4: Center indicator movement
    console.log('\n--- Test: Center indicator smooth movement ---');
    const indicatorResult = await page.evaluate(() => {
        const indicator = document.getElementById('stripCenterIndicator');
        const strip = document.getElementById('worksStrip');
        const wrapper = document.getElementById('worksStripWrapper');

        if (!indicator || !strip || !wrapper) {
            return { error: 'Elements not found' };
        }

        const initialTop = indicator.style.top;
        const initialTransform = indicator.style.transform;

        // Scroll with wheel
        const wheelEvent = new WheelEvent('wheel', {
            deltaY: 200,
            deltaMode: WheelEvent.DOM_DELTA_PIXEL,
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(wheelEvent);

        return new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    initialTop,
                    initialTransform,
                    finalTop: indicator.style.top,
                    finalTransform: indicator.style.transform,
                    moved: indicator.style.top !== initialTop
                });
            }, 500);
        });
    });
    console.log('Indicator result:', JSON.stringify(indicatorResult, null, 2));
    results.desktop.indicator = indicatorResult;

    // Test 5: Inertia/coasting - check if strip coasts after wheel stops
    console.log('\n--- Test: Inertia/coasting ---');
    const inertiaResult = await page.evaluate(() => {
        const strip = document.getElementById('worksStrip');
        const wrapper = document.getElementById('worksStripWrapper');

        if (!strip || !wrapper) {
            return { error: 'Elements not found' };
        }

        // Fire a strong wheel event
        const wheelEvent = new WheelEvent('wheel', {
            deltaY: 500,
            deltaMode: WheelEvent.DOM_DELTA_PIXEL,
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(wheelEvent);

        const positions = [];
        const times = [];

        const track = () => {
            const transform = strip.style.transform;
            const match = transform.match(/translateY\(([-\d.]+)px\)/);
            const pos = match ? parseFloat(match[1]) : 0;
            positions.push(pos);
            times.push(performance.now());

            if (positions.length < 100) { // Track for ~1.6 seconds
                requestAnimationFrame(track);
            } else {
                // Calculate if there's continued movement after wheel events stop
                const deltas = [];
                for (let i = 1; i < positions.length; i++) {
                    deltas.push(Math.abs(positions[i] - positions[i-1]));
                }

                const maxDelta = Math.max(...deltas);
                const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length;
                const hasCoasting = deltas.slice(10).some(d => d > 0.5); // Movement after initial frames

                resolve({
                    positions: positions.slice(0, 20),
                    maxFrameDelta: maxDelta,
                    avgFrameDelta: avgDelta,
                    hasCoasting,
                    totalMovement: Math.abs(positions[positions.length - 1] - positions[0])
                });
            }
        };

        track();
    });
    console.log('Inertia result:', JSON.stringify(inertiaResult, null, 2));
    results.desktop.inertia = inertiaResult;

    await page.waitForTimeout(1000);
    await screenshot('desktop-after-inertia');

    // ============ MOBILE TESTS (375px) ============
    console.log('\n=== MOBILE TESTS (375px) ===');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(500);
    await scrollToWorks();
    await page.waitForTimeout(500);

    // Test 6: Touch/swipe scrolling
    console.log('\n--- Test: Touch swipe scrolling ---');
    const touchResult = await page.evaluate(() => {
        const wrapper = document.getElementById('worksStripWrapper');
        const strip = document.getElementById('worksStrip');

        if (!wrapper || !strip) {
            return { error: 'Elements not found' };
        }

        // Simulate touch start
        const touchStart = new TouchEvent('touchstart', {
            touches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: 400,
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchStart);

        // Simulate touch move (swipe up - which scrolls down)
        const touchMove = new TouchEvent('touchmove', {
            touches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: 200, // Moved up 200px
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchMove);

        const initialTransform = strip.style.transform;

        // Simulate touch end (flick)
        const touchEnd = new TouchEvent('touchend', {
            changedTouches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: 200,
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchEnd);

        return new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    initialTransform,
                    finalTransform: strip.style.transform,
                    moved: strip.style.transform !== initialTransform
                });
            }, 500);
        });
    });
    console.log('Touch result:', JSON.stringify(touchResult, null, 2));
    results.mobile.touchScroll = touchResult;

    await screenshot('mobile-after-touch');

    // Test 7: Momentum/flick scrolling on mobile
    console.log('\n--- Test: Mobile momentum/flick ---');
    const momentumResult = await page.evaluate(() => {
        const wrapper = document.getElementById('worksStripWrapper');
        const strip = document.getElementById('worksStrip');

        if (!wrapper || !strip) {
            return { error: 'Elements not found' };
        }

        // Simulate quick flick gesture
        const startY = 400;
        const endY = 150; // Fast swipe up
        const duration = 100; // ms - very fast

        // Touch start
        const touchStart = new TouchEvent('touchstart', {
            touches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: startY,
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchStart);

        // Touch move quickly
        const touchMove = new TouchEvent('touchmove', {
            touches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: endY,
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchMove);

        // Touch end (flick)
        const touchEnd = new TouchEvent('touchend', {
            changedTouches: [new Touch({
                identifier: 1,
                target: wrapper,
                clientX: 200,
                clientY: endY,
                radiusX: 2.5,
                radiusY: 2.5,
                rotationAngle: 0,
                force: 1
            })],
            bubbles: true,
            cancelable: true
        });
        wrapper.dispatchEvent(touchEnd);

        const positions = [];
        const track = () => {
            const transform = strip.style.transform;
            const match = transform.match(/translateY\(([-\d.]+)px\)/);
            const pos = match ? parseFloat(match[1]) : 0;
            positions.push(pos);

            if (positions.length < 80) {
                requestAnimationFrame(track);
            } else {
                const deltas = [];
                for (let i = 1; i < positions.length; i++) {
                    deltas.push(Math.abs(positions[i] - positions[i-1]));
                }

                const hasMomentum = deltas.slice(5).some(d => d > 1); // Movement continues after touch
                const maxDelta = Math.max(...deltas);

                resolve({
                    positions: positions.slice(0, 15),
                    hasMomentum,
                    maxFrameDelta: maxDelta,
                    totalMovement: Math.abs(positions[positions.length - 1] - positions[0])
                });
            }
        };

        track();
    });
    console.log('Momentum result:', JSON.stringify(momentumResult, null, 2));
    results.mobile.momentum = momentumResult;

    await page.waitForTimeout(1000);
    await screenshot('mobile-after-momentum');

    // Test 8: Check for blocking or artificial delays
    console.log('\n--- Test: No blocking/delays on rapid interactions ---');
    const rapidResult = await page.evaluate(() => {
        const wrapper = document.getElementById('worksStripWrapper');
        const strip = document.getElementById('worksStrip');

        if (!wrapper || !strip) {
            return { error: 'Elements not found' };
        }

        // Fire rapid wheel events
        const wheelEvent = new WheelEvent('wheel', {
            deltaY: 100,
            deltaMode: WheelEvent.DOM_DELTA_PIXEL,
            bubbles: true,
            cancelable: true
        });

        const startTime = performance.now();
        for (let i = 0; i < 10; i++) {
            wrapper.dispatchEvent(wheelEvent);
        }
        const dispatchTime = performance.now() - startTime;

        return new Promise((resolve) => {
            setTimeout(() => {
                resolve({
                    dispatchTime: dispatchTime.toFixed(2),
                    finalTransform: strip.style.transform,
                    responsive: dispatchTime < 50 // Should be near-instant
                });
            }, 300);
        });
    });
    console.log('Rapid interaction result:', JSON.stringify(rapidResult, null, 2));
    results.desktop.rapidInteractions = rapidResult;

    await page.waitForTimeout(500);
    await screenshot('desktop-final');

    // Summary
    console.log('\n=== TEST SUMMARY ===');
    console.log('Desktop:', JSON.stringify(results.desktop, null, 2));
    console.log('Mobile:', JSON.stringify(results.mobile, null, 2));

    // Write results to file
    fs.writeFileSync('/Users/k0f3st72/Stain/test-results.json', JSON.stringify(results, null, 2));
    console.log('\n📄 Results written to test-results.json');

    await browser.close();
    return results;
}

testWorksStrip().catch(console.error);