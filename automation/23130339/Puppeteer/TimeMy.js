import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const BASE = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const RUN_ID = process.env.RUN_ID || `MY-${Date.now()}`;
const ORIGINAL = process.env.ORIGINAL_RUN_ID || null;
const DIR = path.resolve('evidence/executions/23130339/Time_MY', RUN_ID);
fs.mkdirSync(DIR, { recursive: true });
let COMMIT = 'unknown';
try { COMMIT = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
const delay = (ms) => new Promise(r => setTimeout(r, ms));
class Blocked extends Error {}
class Skipped extends Error {}
const DATE = '.orangehrm-timeperiod-picker input';
const CELL = 'table tbody tr:first-child td:nth-child(3) input';
const ERR = '.oxd-input-group__message, .oxd-input-field-error-message';

async function settle(page) {
    await delay(800);
    await page.waitForFunction(() => !document.querySelector('.oxd-loading-spinner'), { timeout: 30000 });
}

async function open(page, url) {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await settle(page);
    if (page.url().includes('/auth/login')) throw new Blocked('Mất phiên đăng nhập');
}

async function button(page, label) {
    const h = await page.evaluateHandle(t => Array.from(document.querySelectorAll('button'))
        .find(b => b.textContent.trim() === t && b.offsetParent) || null, label);
    return h.asElement();
}

async function click(page, label) {
    await page.waitForFunction(t => Array.from(document.querySelectorAll('button'))
        .some(b => b.textContent.trim() === t && b.offsetParent), { timeout: 20000 }, label).catch(() => {});
    const b = await button(page, label);
    if (!b) throw new Blocked(`Không có nút ${label}`);
    await b.click();
    await settle(page);
}

const hasText = (page, re) =>
    page.evaluate((s) => new RegExp(s, 'i').test(document.body.innerText), re.source);

async function expectText(page, re) {
    await page.waitForFunction(s => new RegExp(s, 'i').test(document.body.innerText),
        { timeout: 10000 }, re.source)
        .catch(() => { throw new Error(`Không thấy "${re.source}"`); });
}

async function typeInto(page, selector, value) {
    const el = await page.waitForSelector(selector, { visible: true, timeout: 10000 })
        .catch(() => { throw new Blocked(`Không thấy ô ${selector}`); });
    await el.click();
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    const left = await el.evaluate(e => e.value);
    if (left) throw new Error(`Script không xóa được ô, còn "${left}"`);
    if (value) await el.type(value, { delay: 80 });
}

const value = (page, selector) => page.$eval(selector, e => e.value);

// Autocomplete của OrangeHRM chỉ nhận chuột thật, không nhận element.click() trong evaluate
async function pickOption(p, text) {
    await p.waitForFunction(n => Array.from(document.querySelectorAll('.oxd-autocomplete-option'))
        .some(o => o.innerText.includes(n)), { timeout: 20000 }, text)
        .catch(() => { throw new Blocked(`Không có gợi ý ${text}`); });
    const h = await p.evaluateHandle(n => Array.from(document.querySelectorAll('.oxd-autocomplete-option'))
        .find(o => o.innerText.includes(n)), text);
    await h.asElement().click();
    await delay(800);
}

// Bấm Save, chờ đúng request lưu và chờ rời trang Edit
async function save(p) {
    const pending = p.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('/entries'),
        { timeout: 20000 }).catch(() => null);
    await click(p, 'Save');
    const res = await pending;
    if (!res) {
        const errors = await p.$$eval(ERR, els => els.map(e => e.innerText).join('; '));
        throw new Error(`Không gửi request lưu. Lỗi trên form: ${errors || 'không có'}`);
    }
    if (!res.ok()) throw new Error(`Lưu thất bại, HTTP ${res.status()}`);
    await p.waitForFunction(() => !location.href.includes('editTimesheet'), { timeout: 30000 });
    await settle(p);
}


const PROJECT = 'table tbody .oxd-autocomplete-text-input input';
const cell = (row, col = 3) => `table tbody tr:nth-child(${row}) td:nth-child(${col}) input`;

let admin, user, empNumber, projectA, projectB;
let weeksAgo = 1;
const fixtureLog = {};
let current = '';

async function login(page, username, password) {
    await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('input[name="username"]', { visible: true, timeout: 60000 });
    await page.type('input[name="username"]', username);
    await page.type('input[name="password"]', password);
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 60000 }),
        page.click('button[type="submit"]'),
    ]);
    if (page.url().includes('/auth/login')) throw new Error(`Không đăng nhập được ${username}`);
}

async function api(page, method, url, body) {
    const r = await page.evaluate(async (u, m, b) => {
        const res = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
        return { ok: res.ok, status: res.status, text: await res.text() };
    }, `${BASE}/api/v2/${url}`, method, body || null);
    if (!r.ok) throw new Blocked(`Tạo fixture lỗi: ${method} ${url} -> ${r.status} ${r.text.slice(0, 200)}`);
    return JSON.parse(r.text);
}

// Nhân viên + tài khoản ESS riêng, và 2 project có activity
async function setup() {
    const tag = String(Date.now()).slice(-7);
    const username = `tram_my_${tag}`;
    const password = `Tm!${tag}aZ#9`;
    empNumber = (await api(admin, 'POST', 'pim/employees', { firstName: `TramMy${tag}`, middleName: '', lastName: 'Fixture', employeeId: `M${tag}` })).data.empNumber;
    await api(admin, 'POST', 'admin/users', { username, password, status: true, userRoleId: 2, empNumber });
    const usable = [];
    for (const p of (await api(admin, 'GET', 'time/projects?limit=50')).data) {
        const acts = (await api(admin, 'GET', `time/project/${p.id}/activities?limit=50`)).data;
        if (acts.length && !usable.some(u => u.name === p.name)) usable.push({ id: p.id, name: p.name, activityId: acts[0].id, activity: acts[0].name });
        if (usable.length === 2) break;
    }
    if (usable.length < 2) throw new Error('Demo không đủ 2 project có activity');
    [projectA, projectB] = usable;
    await login(user, username, password);
    fixtureLog.setup = { username, empNumber, projectA: projectA.name, projectB: projectB.name };
}

// Mỗi case dùng một tuần riêng. rows: số dòng có sẵn (mỗi dòng 01:00 ngày đầu tuần)
async function fixture(rows = 1, actions = [], comment = '') {
    weeksAgo += 1;
    const date = new Date(Date.now() - weeksAgo * 7 * 864e5).toISOString().slice(0, 10);
    const t = (await api(user, 'POST', 'time/timesheets', { date })).data;
    if (rows) {
        await api(user, 'PUT', `time/timesheets/${t.id}/entries`, {
            entries: [projectA, projectB].slice(0, rows).map(p => ({ projectId: p.id, activityId: p.activityId, dates: { [t.startDate]: { duration: '01:00' } } })),
            deletedEntries: [],
        });
    }
    for (const action of actions) {
        if (action === 'SUBMIT') await api(user, 'PUT', `time/timesheets/${t.id}`, { action });
        else await api(admin, 'PUT', `time/employees/${empNumber}/timesheets/${t.id}`, comment ? { action, comment } : { action });
    }
    const url = `${BASE}/time/viewMyTimesheet?startDate=${t.startDate}`;
    fixtureLog[current] = { timesheetId: t.id, startDate: t.startDate, rows, actions, url };
    return url;
}

async function view(p, url) {
    await open(p, url);
    await p.waitForFunction(() => /Status:\s*\S+/i.test(document.body.innerText), { timeout: 20000 })
        .catch(() => { throw new Blocked('Không thấy trạng thái timesheet'); });
}

async function edit(p, url) {
    await view(p, url);
    await click(p, 'Edit');
    await p.waitForSelector(PROJECT, { visible: true, timeout: 20000 })
        .catch(() => { throw new Blocked('Không mở được chế độ Edit'); });
}

async function setCell(p, selector, text) {
    await typeInto(p, selector, text);
    const typed = await value(p, selector);
    if (typed !== text) throw new Error(`Script chưa nhập được "${text}", ô đang là "${typed}"`);
    await p.keyboard.press('Tab');
    await delay(300);
}

const projects = (p) => p.$$eval(PROJECT, els => els.map(e => e.value));

async function addRow(p, project) {
    const values = await projects(p);
    if (values.every(Boolean)) {
        const plus = await p.$('table tbody button:has(.bi-plus)');
        if (!plus) throw new Blocked('Không có nút thêm dòng');
        await plus.click();
        await p.waitForFunction((s, n) => document.querySelectorAll(s).length > n, { timeout: 10000 }, PROJECT, values.length);
    }
    const inputs = await p.$$(PROJECT);
    await inputs[inputs.length - 1].type(project.name, { delay: 100 });
    await pickOption(p, project.name);
    const selects = await p.$$('table tbody .oxd-select-text');
    await selects[selects.length - 1].click();
    await p.waitForFunction(() => document.querySelectorAll('.oxd-select-dropdown [role="option"]').length > 1, { timeout: 15000 })
        .catch(() => { throw new Blocked('Không có activity để chọn'); });
    const option = await p.evaluateHandle(n => Array.from(document.querySelectorAll('.oxd-select-dropdown [role="option"]'))
        .find(o => o.innerText.trim() === n) || null, project.activity);
    if (!option.asElement()) throw new Blocked(`Không thấy activity ${project.activity}`);
    await option.asElement().click();
    await delay(500);
}

const rowTotal = (p) => p.$eval('table tbody tr:first-child', tr => tr.lastElementChild.innerText.trim());
const header = (p) => p.$$eval('table thead th', ths => ths.map(t => t.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
const statusLine = (p) => p.evaluate(() => document.body.innerText.match(/Status:[^\n]*/i)?.[0] || '');

// Case âm: nhập giá trị sai, bấm Save, kỳ vọng có lỗi và dữ liệu không đổi
async function rejectInput(p, rows, inputs) {
    const url = await fixture(rows);
    await edit(p, url);
    for (const [row, text] of inputs) {
        await typeInto(p, cell(row), text);
        await p.keyboard.press('Tab');
    }
    const typed = [];
    for (const [row] of inputs) typed.push(await value(p, cell(row)));
    const wanted = inputs.map(i => i[1]);
    await (await button(p, 'Save'))?.click();
    await delay(3000);
    const errors = await p.$$eval(ERR, els => [...new Set(els.map(e => e.innerText))].join('; '));
    await p.screenshot({ path: path.join(DIR, `${current}_error.png`), fullPage: true });
    await edit(p, url);
    const after = [];
    for (const [row] of inputs) after.push(await value(p, cell(row)));
    const detail = `Nhập ${wanted.join(', ')}; ô trước Save: ${typed.join(', ')}; lỗi: ${errors || 'không'}; sau reload: ${after.join(', ')}`;
    if (!errors || after.some(v => v !== '01:00')) throw new Error(detail);
    return detail;
}

async function changeWeek(p, direction) {
    const url = await fixture(1);
    if (direction === 'left') await fixture(1); // tạo sẵn timesheet cho tuần liền trước
    await view(p, url);
    const before = await header(p);
    const arrow = await p.$(`.orangehrm-timeperiod-picker button:has(.bi-chevron-${direction})`);
    if (!arrow) throw new Blocked('Không thấy mũi tên chuyển tuần');
    await arrow.click();
    await delay(1500);
    await settle(p);
    const after = await p.$('table thead th') ? await header(p) : '';
    if (!after || after === before) throw new Error(`Không thấy ngày đổi: trước "${before}", sau "${after}"`);
    return `Trước: ${before}. Sau: ${after}`;
}

async function locked(p, url, status) {
    await view(p, url);
    const line = await statusLine(p);
    if (!line.includes(status)) throw new Blocked(`Fixture cần ${status}, thực tế ${line}`);
    for (const label of ['Edit', 'Submit']) if (await button(p, label)) throw new Error(`Vẫn còn nút ${label} khi ${line}`);
    if (await p.$('table tbody input')) throw new Error('Bảng vẫn có ô nhập');
    return `${line}; không có Edit, Submit, bảng chỉ đọc`;
}

const cases = {
    AddRow_01: ['Thêm dòng công việc mới', async (p) => {
        const url = await fixture(0);
        await edit(p, url);
        await addRow(p, projectA);
        await setCell(p, cell(1), '01:00');
        await save(p);
        await edit(p, url);
        const rows = await projects(p);
        if (!rows.some(v => v.includes(projectA.name))) throw new Error('Sau reload không thấy dòng mới');
        return `Dòng ${projectA.name} còn sau reload`;
    }],
    AddRow_02: ['Báo lỗi khi thêm dòng trùng', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        await addRow(p, projectA);
        await (await button(p, 'Save'))?.click();
        await delay(3000);
        const duplicate = await p.$$eval(ERR, els => els.some(e => /duplicate/i.test(e.innerText)));
        await p.screenshot({ path: path.join(DIR, `${current}_error.png`), fullPage: true });
        await edit(p, url);
        const count = (await projects(p)).length;
        if (!duplicate || count !== 1) throw new Error(`Báo Duplicate: ${duplicate}, số dòng sau reload: ${count}`);
        return 'Báo Duplicate Record, vẫn còn 1 dòng';
    }],
    DelRow_01: ['Xóa dòng công việc', async (p) => {
        const url = await fixture(2);
        await edit(p, url);
        const trash = await p.$$('table tbody button:has(.bi-trash)');
        if (trash.length < 2) throw new Blocked('Không đủ 2 dòng');
        await trash[1].click();
        await delay(800);
        await save(p);
        await view(p, url);
        const text = await p.$eval('table', t => t.innerText);
        if (!/01:00/.test(text) || /02:00/.test(text)) throw new Error(`Total không đúng sau khi xóa: ${text}`);
        await edit(p, url);
        const count = (await projects(p)).length;
        if (count !== 1) throw new Error(`Còn ${count} dòng`);
        return 'Còn 1 dòng, Total giảm từ 02:00 xuống 01:00';
    }],
    Input_01: ['Nhập 8 và 4.5 giờ', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        await setCell(p, cell(1, 3), '8');
        await setCell(p, cell(1, 4), '4.5');
        await save(p);
        await view(p, url);
        const total = await rowTotal(p);
        if (total !== '12:30') throw new Error(`Row Total là ${total}, kỳ vọng 12:30`);
        return 'Lưu được, Row Total 12:30 (tương đương 12.50 giờ)';
    }],
    Input_02: ['Nhập 0 giờ', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        await setCell(p, cell(1), '0');
        await save(p);
        await edit(p, url);
        const saved = await value(p, cell(1));
        if (!['00:00', '0', ''].includes(saved)) throw new Error(`Sau reload ô là "${saved}"`);
        return `Lưu được, sau reload ô là "${saved}"`;
    }],
    Limit_01: ['Chặn quá 24 giờ trong ngày', (p) => rejectInput(p, 1, [[1, '25']])],
    Limit_02: ['Chặn tổng nhiều project quá 24 giờ', (p) => rejectInput(p, 2, [[1, '15'], [2, '10']])],
    Format_01: ['Chặn số âm', (p) => rejectInput(p, 1, [[1, '-5']])],
    Format_02: ['Chặn chữ cái', (p) => rejectInput(p, 1, [[1, 'abc']])],
    Calc_01: ['Row Total', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        for (let i = 0; i < 7; i++) await setCell(p, cell(1, 3 + i), i < 5 ? '8' : '0');
        await save(p);
        await view(p, url);
        const total = await rowTotal(p);
        if (total !== '40:00') throw new Error(`Row Total là ${total}`);
        return 'Row Total sau Save là 40:00';
    }],
    Calc_02: ['Column Total', async (p) => {
        const url = await fixture(2);
        await edit(p, url);
        await setCell(p, cell(1), '4');
        await setCell(p, cell(2), '4');
        await save(p);
        await view(p, url);
        const total = await p.$$eval('table tbody tr', trs => {
            const row = trs.find(tr => tr.className.includes('--total'));
            return row ? row.children[2].innerText.trim() : 'không thấy dòng Total';
        });
        if (total !== '08:00') throw new Error(`Column Total là ${total}`);
        return 'Column Total ngày đầu tuần là 08:00';
    }],
    Nav_01: ['Chuyển tuần kế tiếp', (p) => changeWeek(p, 'right')],
    Nav_02: ['Chuyển tuần trước', (p) => changeWeek(p, 'left')],
    Save_01: ['Save Draft', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        await setCell(p, cell(1), '07:00');
        await save(p);
        await view(p, url);
        await p.reload({ waitUntil: 'networkidle2' });
        await expectText(p, /Status:\s*Not Submitted/);
        await expectText(p, /07:00/);
        return 'Sau F5 còn 07:00, Status: Not Submitted';
    }],
    Reset_01: ['Cancel khi chưa lưu', async (p) => {
        const url = await fixture(1);
        await edit(p, url);
        await setCell(p, cell(1), '05:00');
        await click(p, 'Cancel');
        await edit(p, url);
        const after = await value(p, cell(1));
        if (after !== '01:00') throw new Error(`Sau Cancel ô là "${after}"`);
        return 'Giá trị giữ nguyên 01:00';
    }],
    Submit_01: ['Submit timesheet trống', async (p) => {
        const url = await fixture(0);
        await view(p, url);
        const submit = await button(p, 'Submit');
        if (!submit) return 'Không có nút Submit cho timesheet trống';
        await submit.click();
        await delay(3000);
        await view(p, url);
        const line = await statusLine(p);
        if (!line.includes('Not Submitted')) throw new Error(`Hệ thống cho Submit timesheet trống, ${line}`);
        return `Không nộp được, ${line}`;
    }],
    Submit_02: ['Submit hợp lệ', async (p) => {
        const url = await fixture(1);
        await view(p, url);
        await click(p, 'Submit');
        await expectText(p, /Status:\s*Submitted/);
        return 'Status: Submitted';
    }],
    State_01: ['Read-only sau Submit', async (p) => locked(p, await fixture(1, ['SUBMIT']), 'Submitted')],
    State_02: ['Timesheet bị Reject', async (p) => {
        await view(p, await fixture(1, ['SUBMIT', 'REJECT'], 'Tu choi de test'));
        await expectText(p, /Status:\s*Rejected/);
        if (!await button(p, 'Edit')) throw new Error('Không có nút Edit khi Rejected');
        return 'Status: Rejected, có nút Edit';
    }],
    State_03: ['Timesheet đã Approve', async (p) => locked(p, await fixture(1, ['SUBMIT', 'APPROVE']), 'Approved')],
    Comment_01: ['Lịch sử comment', async (p) => {
        const comment = `Ly do test ${Date.now()}`;
        await view(p, await fixture(1, ['SUBMIT', 'REJECT'], comment));
        await expectText(p, /Actions Performed/);
        await expectText(p, new RegExp(comment));
        return `Có Actions Performed và comment "${comment}"`;
    }],
};

const results = [];
const startedAt = new Date().toISOString();
const ONLY = process.env.ONLY?.split(',').map(x => x.trim());
let browser, setupError = '';
try {
    browser = await puppeteer.launch({ headless: process.env.HEADLESS === 'true', defaultViewport: { width: 1366, height: 768 } });
    admin = await browser.newPage();
    const context = await (browser.createBrowserContext?.() ?? browser.createIncognitoBrowserContext());
    user = await context.newPage();
    await login(admin, 'Admin', 'admin123');
    await setup();
} catch (e) {
    setupError = `Lỗi môi trường hoặc fixture: ${e.message}`;
}

for (const [id, [description, run]] of Object.entries(cases)) {
    if (ONLY && !ONLY.includes(id)) continue;
    current = `TIME_MY_${id}`;
    let status = 'BLOCKED', note = setupError, screenshot = '';
    const time = new Date().toISOString();
    if (!setupError) {
        try {
            await user.bringToFront();
            note = await run(user);
            status = 'PASSED';
        } catch (e) {
            status = e instanceof Blocked ? 'BLOCKED' : 'FAILED';
            note = e.message;
        }
        const file = path.join(DIR, `${current}.png`);
        try {
            await user.screenshot({ path: file, fullPage: true });
            screenshot = path.relative(process.cwd(), file).replaceAll('\\', '/');
        } catch {}
    }
    results.push({ runId: RUN_ID, originalRunId: ORIGINAL, commit: COMMIT, caseId: current, description, status, note, screenshot, time });
    console.log(`[${status}] ${current}: ${note}`);
}

const count = (s) => results.filter(r => r.status === s).length;
const summary = { total: results.length, passed: count('PASSED'), failed: count('FAILED'), blocked: count('BLOCKED') };
const write = (n, d) => fs.writeFileSync(path.join(DIR, n), JSON.stringify(d, null, 2));
write('my_timesheets_execution_report.json', results);
write('run_info.json', { runId: RUN_ID, originalRunId: ORIGINAL, commit: COMMIT, startedAt, finishedAt: new Date().toISOString(), fixtures: fixtureLog, summary });
console.log(summary, `\nBáo cáo: ${DIR}`);
await browser?.close();