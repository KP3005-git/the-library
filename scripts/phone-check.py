"""Check the built app at phone width and optionally capture screenshots."""

import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4173/the-library/"


def check_now(page):
    expect(page.locator(".wordmark")).to_have_text("The Library")
    expect(page.locator(".wordmark")).to_be_visible()
    expect(page.get_by_role("heading", name="How to Win Friends and Influence People")).to_be_visible()
    expect(page.locator("#book-duration")).to_have_text("7h 18m")
    expect(page.get_by_text("Not started", exact=True)).to_be_visible()
    expect(page.locator("blockquote")).not_to_have_text("")
    expect(page.locator("blockquote")).to_be_visible()
    expect(page.locator("figcaption")).to_have_text("— James Clear, Atomic Habits")
    expect(page.locator("figcaption")).to_be_visible()
    expect(page.get_by_text("“Did not read today yet.”", exact=True)).to_be_visible()
    expect(page.get_by_role("link", name="Open in Spotify")).to_have_attribute(
        "href", "https://open.spotify.com/show/3UfAQ6yAJQqHjifKaQ2Nm5"
    )
    for name in ("Now", "Up Next", "Shelf"):
        expect(page.get_by_role("link", name=name, exact=True)).to_be_visible()


def check_width(page):
    assert page.evaluate(
        "innerWidth === 390 && document.documentElement.scrollWidth === innerWidth"
    ), "The layout overflows a 390px viewport."


def open_tab(page, name):
    tab = page.get_by_role("link", name=name, exact=True)
    tab.click()
    expect(tab).to_have_attribute("aria-current", "page")
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    expect(page.locator("#now")).to_be_hidden()
    return page.get_by_role("region", name=name, exact=True)


def check_up_next(page):
    section = open_tab(page, "Up Next")
    queue = section.get_by_role("region", name="Queue").get_by_role("listitem")
    expect(queue).to_have_count(6)
    for index, title in enumerate(("The Like Switch", "Die With Zero")):
        expect(queue.nth(index).get_by_role("heading", name=title)).to_be_visible()
    future = section.get_by_role("region", name="Future picks")
    expect(future.get_by_role("heading", name="Built to Sell")).to_be_visible()
    check_width(page)


def check_shelf(page):
    section = open_tab(page, "Shelf")
    stats = section.get_by_role("list", name="Library stats")
    expect(stats).to_be_visible()
    expect(stats.get_by_role("listitem")).to_have_text([
        "4 finished", "1 in progress", "6 queued", "3 on the bench",
        "22h 08m finished listen time", "1 rating in", "3 ratings pending",
    ])
    atomic = section.get_by_role("listitem").filter(has=page.get_by_role("heading", name="Atomic Habits"))
    expect(atomic.get_by_text("7.5/10", exact=True)).to_be_visible()
    mom = section.get_by_role("listitem").filter(has=page.get_by_role("heading", name="The Mom Test"))
    expect(mom.get_by_text("Rating pending", exact=True)).to_be_visible()
    expect(section.get_by_text("Rating pending", exact=True)).to_have_count(3)
    check_width(page)


def check_book(page, title):
    detail = page.get_by_role("region", name="Book detail")
    expect(detail.get_by_role("heading", name=title, exact=True)).to_be_visible()
    expect(page.locator(".tabs [aria-current]")).to_have_count(0)
    back = detail.get_by_role("link", name="Back")
    assert back.bounding_box()["height"] >= 44
    check_width(page)
    return detail


def check_atomic_habits(page):
    detail = check_book(page, "Atomic Habits")
    expect(detail.get_by_text("5h 35m", exact=True)).to_be_visible()
    rating = detail.get_by_text("7.5/10", exact=True)
    expect(rating).to_be_visible()
    assert rating.evaluate("""element => {
        const swatch = document.createElement('span');
        swatch.style.color = 'var(--gold)';
        element.append(swatch);
        const matches = getComputedStyle(element).color === getComputedStyle(swatch).color;
        swatch.remove();
        return matches;
    }""")
    points = detail.get_by_role("region", name="Key points")
    expect(points.get_by_role("listitem")).to_have_count(15)
    expect(points.get_by_role("heading", name=re.compile("level of your systems"))).to_be_visible()
    expect(points.get_by_text("Who Titan, Forge, Sterling, Jarvis", exact=True)).to_be_visible()
    expect(points.get_by_text(re.compile("^Apply For lifting"))).to_be_visible()
    quotes = detail.get_by_role("region", name="Credited quotes")
    expect(quotes.get_by_role("listitem")).to_have_count(23)
    expect(quotes.get_by_text("From Atomic Habits by James Clear", exact=True).first).to_be_visible()
    return detail


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chrome", help="Path to a local Chrome executable")
    parser.add_argument("--screenshots", type=Path, help="Optional screenshot directory")
    args = parser.parse_args()

    def capture(page, name):
        if args.screenshots:
            args.screenshots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=args.screenshots / name, full_page=True)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chrome)
        context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
        )
        page = context.new_page()
        redirect = context.request.get(URL.rstrip("/"), max_redirects=0)
        assert redirect.status == 308
        assert redirect.headers["location"] == "/the-library/"
        page.goto(URL)
        check_now(page)
        check_width(page)
        expect(page.locator(".masthead img")).to_have_js_property("naturalWidth", 180)
        for name, value in (
            ("apple-mobile-web-app-title", "Library"),
            ("apple-mobile-web-app-capable", "yes"),
            ("apple-mobile-web-app-status-bar-style", "default"),
        ):
            expect(page.locator(f'meta[name="{name}"]')).to_have_attribute("content", value)
        expect(page.locator('link[rel="apple-touch-icon"]')).to_have_attribute(
            "href", "./assets/icon-180.png"
        )

        hint = page.locator("#install-hint")
        if not hint.is_visible():
            page.evaluate("""() => {
                const event = new Event('beforeinstallprompt', { cancelable: true });
                event.prompt = async () => {};
                event.userChoice = Promise.resolve({ outcome: 'accepted' });
                window.dispatchEvent(event);
            }""")
        expect(hint).to_be_visible()
        check_now(page)
        check_width(page)
        dismiss = hint.get_by_role("button", name="Dismiss install hint")
        assert dismiss.bounding_box()["height"] >= 44
        install = hint.get_by_role("button", name="Install", exact=True)
        if install.is_visible():
            assert install.bounding_box()["height"] >= 44
        capture(page, "install-390.png")
        dismiss.click()
        page.reload()
        check_now(page)
        expect(hint).to_be_hidden()
        capture(page, "now-390.png")

        skip = page.get_by_role("link", name="Skip to content")
        page.keyboard.press("Tab")
        expect(skip).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("main")).to_be_focused()
        assert page.url == URL

        check_up_next(page)
        capture(page, "up-next-390.png")
        check_shelf(page)
        capture(page, "shelf-390.png")
        page.get_by_role("link", name="Atomic Habits", exact=True).click()
        detail = check_atomic_habits(page)
        expect(detail.get_by_role("heading", name="Atomic Habits", exact=True)).to_be_focused()
        expect(detail.get_by_role("region", name="Reflections").locator("li > p > strong").first).to_be_visible()
        capture(page, "atomic-habits-390.png")
        detail.get_by_role("link", name="Back").click()
        expect(page.get_by_role("heading", name="Shelf", exact=True)).to_be_visible()
        expect(page.get_by_role("link", name="Shelf", exact=True)).to_have_attribute("aria-current", "page")

        expect(page.get_by_role("link", name="Shelf", exact=True)).to_be_focused()

        page.goto(URL + "#book/the-e-myth-revisited")
        detail = check_book(page, "The E-Myth Revisited")
        reflections = detail.get_by_role("region", name="Reflections")
        expect(reflections.get_by_role("listitem")).to_have_count(11)
        expect(reflections.get_by_role("listitem").first).to_be_visible()
        expect(reflections.locator("li > p > strong").first).to_be_visible()
        expect(detail.get_by_text("No notes yet.", exact=True)).to_be_visible()
        expect(detail.get_by_text("No quotes yet.", exact=True)).to_be_visible()
        expect(detail.get_by_text("Rating pending", exact=True)).to_be_visible()
        capture(page, "e-myth-390.png")

        check_up_next(page)
        page.get_by_role("link", name="$100M Offers", exact=True).click()
        detail = check_book(page, "$100M Offers")
        for message in ("No notes yet.", "No quotes yet.", "No progress recorded yet.", "No reflections yet."):
            expect(detail.get_by_text(message, exact=True)).to_be_visible()
        expect(detail.get_by_role("link", name="Open in Spotify")).to_be_visible()
        expect(detail.locator(".detail-rating")).to_have_count(0)
        capture(page, "empty-state-390.png")
        detail.get_by_role("link", name="Back").click()
        expect(page.get_by_role("heading", name="Up Next", exact=True)).to_be_visible()
        page.get_by_role("link", name="Built to Sell", exact=True).click()
        check_book(page, "Built to Sell")

        page.get_by_role("link", name="Now", exact=True).click()
        page.get_by_role("link", name="How to Win Friends and Influence People", exact=True).click()
        detail = check_book(page, "How to Win Friends and Influence People")
        expect(detail.get_by_text(re.compile("^none sent"))).to_be_visible()
        expect(detail.get_by_text("7h 18m", exact=True)).to_be_visible()
        expect(detail.get_by_role("link", name="Back")).to_have_attribute("href", "#now")
        detail.get_by_role("link", name="Back").click()

        page.wait_for_function("navigator.serviceWorker.controller !== null")
        assert page.evaluate("(async () => (await navigator.serviceWorker.ready).scope)()") == URL
        context.set_offline(True)
        assert page.evaluate("navigator.onLine") is False
        response = page.reload()
        assert response and response.from_service_worker, "The offline reload missed the service worker."
        check_now(page)
        check_width(page)
        expect(hint).to_be_hidden()
        capture(page, "now-offline-390.png")
        check_up_next(page)
        check_shelf(page)

        page.goto(URL + "#book/atomic-habits")
        response = page.reload()
        assert response and response.from_service_worker, "The offline book reload missed the service worker."
        detail = check_atomic_habits(page)
        expect(detail.get_by_role("link", name="Back")).to_have_attribute("href", "#shelf")

        page.goto(URL + "#book/unknown")
        detail = check_book(page, "Book not found")
        expect(detail.get_by_role("link", name="Back")).to_have_attribute("href", "#now")
        browser.close()

    print("390px layout, navigation and offline reload passed.")


if __name__ == "__main__":
    main()
