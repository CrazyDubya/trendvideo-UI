// API fields (video description, url, thumbnail_url) are third-party data: the description is
// written by the video's creator. They must not become markup or script in the page.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');

async function render(video) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), {
        url: 'https://example.test/', runScripts: 'dangerously'
    });
    const w = dom.window;
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.fetch = async () => ({ ok: true, json: async () => ({ data: [{ id: 'x', type: 'tiktok', ...video }] }) });
    w.localStorage.setItem('virloApiKey', 'synthetic-not-a-credential');
    w.eval(fs.readFileSync(path.join(root, 'app.js'), 'utf8'));
    if (w.document.readyState === 'loading') await new Promise(r => w.document.addEventListener('DOMContentLoaded', r, { once: true }));
    w.__opened = [];
    w.open = (u) => { w.__opened.push(u); };
    w.document.getElementById('fetchTikTokBtn').click();
    for (let i = 0; i < 40; i++) await Promise.resolve();
    return w;
}

test('control: ordinary description and url render and open normally', async () => {
    const w = await render({ description: 'Cats doing cat things', url: 'https://example.com/v/1', thumbnail_url: 'https://example.com/t.jpg' });
    const card = w.document.querySelector('#tiktokGrid .video-card');
    assert.ok(card);
    assert.equal(card.querySelector('img').getAttribute('alt'), 'Cats doing cat things');
    card.click();
    assert.deepEqual(w.__opened, ['https://example.com/v/1']);
});

test('a quote in the description cannot add attributes to the thumbnail', async () => {
    const w = await render({ description: 'x" data-injected="1', url: '#', thumbnail_url: 'https://example.com/t.jpg' });
    const img = w.document.querySelector('#tiktokGrid .video-card img');
    assert.equal(img.getAttribute('alt'), 'x" data-injected="1');
    assert.equal(img.hasAttribute('data-injected'), false);
});

test('a url with quote and paren cannot break out of the click handler', async () => {
    const w = await render({ description: 'v', url: "');window.__pwned=1;('", thumbnail_url: 'https://example.com/t.jpg' });
    w.__pwned = 0;
    // Run any inline handler the way a browser would.
    const card = w.document.querySelector('#tiktokGrid .video-card');
    const inline = card.getAttribute('onclick');
    if (inline) w.eval(inline);
    card.click();
    assert.notEqual(w.__pwned, 1);
});

test('javascript: and non-http urls are not opened', async () => {
    const w = await render({ description: 'v', url: 'javascript:alert(1)', thumbnail_url: 'https://example.com/t.jpg' });
    w.document.querySelector('#tiktokGrid .video-card').click();
    assert.deepEqual(w.__opened, []);
});
