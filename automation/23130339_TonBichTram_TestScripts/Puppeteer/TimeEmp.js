import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const BASE = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const RUN_ID = process.env.RUN_ID || `EMP-${Date.now()}`;
const DIR = path.resolve('evidence/executions/23130339/Time_EMP', RUN_ID);
if (fs.existsSync('fixtures.json')) {
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync('fixtures.json', 'utf-8')))) {
        if (v && !process.env[k]) process.env[k] = v;
    }
}
const EMP = process.env.EMP_NAME; // tên nhân viên có thật, đã có timesheet
fs.mkdirSync(DIR, { recursive: true });
const FIXTURES = ['EMP_NAME', 'EMP_APPROVE_URL', 'EMP_REJECT_URL', 'EMP_REJECT_EMPTY_URL', 'EMP_EDIT_URL',
    'EMP_PROJECT', 'EMP_CREATE_URL', 'EMP_LOG_URL', 'EMP_NOT_SUBMITTED_URL'];
let COMMIT = 'unknown';
try { COMMIT = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
const ORIGINAL = process.env.ORIGINAL_RUN_ID || null; // dùng khi retest

const delay = (ms) => new Promise(r => setTimeout(r, ms));
class Blocked extends Error {}
class Skipped extends Error {}
const need = (name) => {
    if (!process.env[name]) throw new Blocked(`Thiếu fixture ${name}`);
    return process.env[name];
};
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

async function openState(page, envName, status) {
    await open(page, need(envName)); // URL của đúng timesheet dùng làm fixture
    await page.waitForFunction(() => /Status:\s*\S+/i.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    if (!await hasText(page, new RegExp(`Status:\\s*${status}`))) {
        const actual = await page.evaluate(() => document.body.innerText.match(/Status:[^\n]*/i)?.[0] || 'không thấy Status');
        throw new Blocked(`Fixture ${envName} cần ${status}, thực tế: ${actual} (${page.url()})`);
    }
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

async function openEdit(page) {
    await open(page, need('EMP_EDIT_URL'));
    await click(page, 'Edit');
    await page.waitForSelector(CELL, { visible: true, timeout: 10000 })
        .catch(() => { throw new Blocked('Không mở được bảng ở chế độ Edit'); });
}

const PROJECT = 'table tbody .oxd-autocomplete-text-input input';
const LIST = `${BASE}/time/viewEmployeeTimesheet`;
const projects = (p) => p.$$eval(PROJECT, els => els.map(e => e.value));

async function editRows(p) {
    await openEdit(p);
    await p.waitForSelector(PROJECT, { visible: true, timeout: 10000 })
        .catch(() => { throw new Blocked('Không thấy ô Project'); });
    return projects(p);
}

// Thêm một dòng mới ở chế độ Edit: Project, Activity đầu tiên, 1 giờ
async function addRow(p, project) {
    await p.waitForSelector(PROJECT, { visible: true, timeout: 10000 })
        .catch(() => { throw new Blocked('Không thấy bảng ở chế độ Edit'); });
    const values = await projects(p);
    if (values.every(Boolean)) {
        const plus = await p.$('table tbody button:has(.bi-plus)');
        if (!plus) throw new Blocked('Không có nút thêm dòng');
        await plus.click();
        await p.waitForFunction((sel, n) => document.querySelectorAll(sel).length > n,
            { timeout: 10000 }, PROJECT, values.length);
    }
    const inputs = await p.$$(PROJECT);
    const index = inputs.length - 1;
    await inputs[index].type(project, { delay: 100 });
    await pickOption(p, project);
    const selects = await p.$$('table tbody .oxd-select-text');
    await selects[selects.length - 1].click();
    await p.waitForFunction(() => document.querySelectorAll('.oxd-select-dropdown [role="option"]').length > 1,
        { timeout: 15000 }).catch(() => { throw new Blocked(`Project ${project} không có activity`); });
    await (await p.$$('.oxd-select-dropdown [role="option"]'))[1].click();
    await delay(500);
    const rowHandle = await inputs[index].evaluateHandle(e => e.closest('tr'));
    const day = await rowHandle.$('td:nth-child(3) input');
    await day.type('01:00');
    await p.keyboard.press('Tab');
}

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

const cases = {
    Edit_02: async (p) => {
        const project = need('EMP_PROJECT');
        const before = await editRows(p);
        if (before.some(v => v.includes(project))) throw new Blocked(`Timesheet đã có project ${project}, chọn project khác`);
        await addRow(p, project);
        await save(p);
        const after = await editRows(p);
        if (!after.some(v => v.includes(project))) throw new Error('Sau reload không thấy dòng mới');
        return `Dòng ${project} còn sau reload`;
    },
    Edit_03: async (p) => {
        const before = await editRows(p);
        if (before.filter(Boolean).length < 2) throw new Blocked('Cần timesheet có ít nhất 2 dòng');
        const target = before[before.length - 1];
        const trash = await p.$$('table tbody button:has(.bi-trash)');
        if (!trash.length) throw new Blocked('Không thấy nút xóa dòng');
        await trash[trash.length - 1].click();
        await delay(800);
        await save(p);
        const after = await editRows(p);
        if (after.length !== before.length - 1) throw new Error(`Số dòng trước ${before.length}, sau ${after.length}`);
        return `Đã xóa dòng ${target} (xem ảnh để kiểm tra Total)`;
    },
    Create_01: async (p) => {
        const project = need('EMP_PROJECT');
        await open(p, need('EMP_CREATE_URL'));
        await click(p, 'Create Timesheet');
        await expectText(p, /Status:\s*Not Submitted/);
        await click(p, 'Edit');
        await addRow(p, project);
        await save(p);
        await expectText(p, /Status:\s*Not Submitted/);
        await expectText(p, new RegExp(project.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        return 'Tạo timesheet, lưu 1 dòng, trạng thái Not Submitted';
    },
    Log_01: async (p) => {
        await open(p, need('EMP_LOG_URL'));
        await expectText(p, /Actions Performed/);
        await expectText(p, /Approved|Rejected/);
        return 'Có bảng Actions Performed với Approved/Rejected (xem ảnh để đối chiếu người, ngày, comment)';
    },
    Status_01: async (p) => {
        await open(p, LIST);
        await expectText(p, /Select Employee/);
        if (!await p.evaluate(() => Array.from(document.querySelectorAll('label')).some(l => l.innerText.trim() === 'Status'))) {
            throw new Skipped('Trang Employee Timesheets không có bộ lọc Status');
        }
        throw new Blocked('Có bộ lọc Status, cần kiểm tra tay');
    },
    Status_02: async (p) => {
        await openState(p, 'EMP_NOT_SUBMITTED_URL', 'Not Submitted');
        return 'Admin xem được timesheet Not Submitted';
    },
    Bulk_01: async (p) => {
        await open(p, LIST);
        await expectText(p, /Select Employee/);
        if (!await p.$('.oxd-table input[type="checkbox"]') && !await button(p, 'Approve Selected')) {
            throw new Skipped('Không có checkbox hay nút duyệt hàng loạt');
        }
        throw new Blocked('Có giao diện chọn nhiều, cần kiểm tra tay');
    },
    Export_01: async (p) => {
        await open(p, need('EMP_EDIT_URL'));
        await expectText(p, /Status:/);
        const found = await p.evaluate(() => Array.from(document.querySelectorAll('button, a'))
            .some(e => /export|print|download/i.test(e.innerText)));
        if (!found) throw new Skipped('Trang timesheet không có Export/Print');
        throw new Blocked('Có Export/Print, cần kiểm tra file xuất bằng tay');
    },
    Security_01: async (p) => {
        const url = need('EMP_EDIT_URL');
        const b = p.browser();
        const context = await (b.createBrowserContext?.() ?? b.createIncognitoBrowserContext());
        try {
            const guest = await context.newPage();
            await guest.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            if (!guest.url().includes('/auth/login')) throw new Error(`Chưa đăng nhập vẫn ở ${guest.url()}`);
        } finally {
            await context.close();
        }
        return 'Chưa đăng nhập bị chuyển về trang login (chưa kiểm tra phân quyền tài khoản ESS)';
    },
    Search_01: async (p) => {
        if (!EMP) throw new Blocked('Thiếu fixture EMP_NAME');
        await open(p, `${BASE}/time/viewEmployeeTimesheet`);
        await typeInto(p, '.oxd-autocomplete-text-input input', EMP);
        await pickOption(p, EMP);
        await click(p, 'View');
        await expectText(p, /Timesheet for/);
        return `Mở được timesheet của ${EMP}`;
    },
    Search_02: async (p) => {
        await open(p, `${BASE}/time/viewEmployeeTimesheet`);
        await typeInto(p, '.oxd-autocomplete-text-input input', 'NonExistUser');
        await delay(3000);
        await click(p, 'View');
        await p.waitForSelector(ERR, { visible: true, timeout: 5000 })
            .catch(() => { throw new Error('Không hiện lỗi Invalid'); });
        return 'Hiện lỗi validation';
    },
    Search_03: async (p) => {
        await open(p, `${BASE}/time/viewEmployeeTimesheet`);
        await click(p, 'View');
        await expectText(p, /Required/);
        return 'Hiện Required';
    },
    Approve_01: async (p) => {
        await openState(p, 'EMP_APPROVE_URL', 'Submitted');
        await click(p, 'Approve');
        await expectText(p, /Status:\s*Approved/);
        return 'Status: Approved';
    },
    Approve_02: async (p) => {
        await openState(p, 'EMP_APPROVE_URL', 'Approved');
        for (const label of ['Approve', 'Reject', 'Edit']) {
            if (await button(p, label)) throw new Error(`Vẫn còn nút ${label}`);
        }
        return 'Không còn nút Approve, Reject, Edit';
    },
    Reject_01: async (p) => {
        await openState(p, 'EMP_REJECT_URL', 'Submitted');
        await typeInto(p, 'textarea', 'Sai so gio ngay T3');
        await click(p, 'Reject');
        await expectText(p, /Status:\s*Rejected/);
        return 'Status: Rejected';
    },
    Reject_02: async (p) => {
        await openState(p, 'EMP_REJECT_EMPTY_URL', 'Submitted');
        await click(p, 'Reject');
        if (await p.$(ERR)) return 'Yêu cầu nhập comment';
        await expectText(p, /Status:\s*Rejected/);
        return 'Cho Reject với comment rỗng';
    },
    Edit_01: async (p) => {
        await openEdit(p);
        const next = (await value(p, CELL)) === '07:00' ? '06:00' : '07:00';
        await typeInto(p, CELL, next);
        await p.keyboard.press('Tab');
        await delay(500);
        const typed = await value(p, CELL);
        if (typed !== next) throw new Error(`Script chưa nhập được ${next}, ô đang là "${typed}"`);
        await save(p);
        await openEdit(p);
        const saved = await value(p, CELL);
        if (saved !== next) throw new Error(`Nhập ${next}, sau reload là "${saved}"`);
        return `Lưu được ${saved} (cần xem ảnh để kiểm tra Total)`;
    },
    Edit_04: async (p) => {
        await openEdit(p);
        const before = await value(p, CELL);
        await typeInto(p, CELL, '26');
        const typed = await value(p, CELL);
        if (typed !== '26') throw new Error(`Script chưa nhập được 26, ô đang là "${typed}"`);
        await (await button(p, 'Save'))?.click();
        await delay(2000);
        const blocked = await p.$(ERR);
        const message = blocked ? await blocked.evaluate(e => e.innerText) : '';
        await p.screenshot({ path: path.join(DIR, 'TIME_EMP_Edit_04_error.png'), fullPage: true });
        await openEdit(p);
        const after = await value(p, CELL);
        if (!blocked || after !== before) throw new Error(`Trước "${before}", sau "${after}", có lỗi: ${!!blocked}`);
        return `Chặn giá trị 26 với lỗi "${message}", dữ liệu giữ nguyên`;
    },
    Nav_01: async (p) => {
        await open(p, need('EMP_EDIT_URL'));
        const read = () => p.evaluate(() => Array.from(document.querySelectorAll('table thead th'))
            .map(th => th.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
        await p.waitForSelector('table thead th', { timeout: 15000 })
            .catch(() => { throw new Blocked('Không thấy bảng timesheet'); });
        const before = await read();
        for (const [direction, expectSame] of [['left', false], ['right', true]]) {
            const current = await read();
            const arrow = await p.$(`.orangehrm-timeperiod-picker button:has(.bi-chevron-${direction})`);
            if (!arrow) throw new Blocked(`Không thấy mũi tên ${direction}`);
            await arrow.click();
            await p.waitForFunction(old => {
                const now = Array.from(document.querySelectorAll('table thead th'))
                    .map(th => th.innerText.replace(/\s+/g, ' ').trim()).join(' | ');
                return now && now !== old;
            }, { timeout: 20000 }, current).catch(() => { throw new Error(`Bấm ${direction} nhưng các ngày không đổi: ${current}`); });
            await settle(p);
            if (expectSame && await read() !== before) throw new Error('Quay lại không đúng tuần ban đầu');
        }
        return 'Chuyển tuần trước rồi tuần sau, ngày trên bảng đổi đúng';
    },
    Reset_01: async (p) => {
        await openEdit(p);
        const before = await value(p, CELL);
        await typeInto(p, CELL, before === '05:00' ? '04:00' : '05:00');
        await click(p, 'Cancel');
        await openEdit(p);
        const after = await value(p, CELL);
        if (after !== before) throw new Error(`Trước "${before}", sau Cancel "${after}"`);
        return 'Giá trị giữ nguyên';
    },
};

// Thứ tự đủ 20 ID. ID chưa có trong "cases" được ghi UNTESTED
const IDS = ['Search_01', 'Search_02', 'Search_03', 'Approve_01', 'Approve_02', 'Reject_01', 'Reject_02',
    'Edit_01', 'Edit_02', 'Edit_03', 'Edit_04', 'Nav_01', 'Create_01', 'Log_01', 'Status_01',
    'Status_02', 'Reset_01', 'Bulk_01', 'Export_01', 'Security_01'];

// Mô tả và kỳ vọng của 20 case, theo đúng thứ tự chạy
const META = {
    "Search_01": [
        "Tìm kiếm bảng giờ nhân viên theo Tên hợp lệ",
        "Hiển thị đúng bảng giờ nhân viên, thông tin tên và tuần chính xác"
    ],
    "Search_02": [
        "Tìm kiếm với tên nhân viên không tồn tại",
        "Hiển thị cảnh báo No Records Found / Invalid, không chuyển hướng"
    ],
    "Search_03": [
        "Bỏ trống ô tên nhân viên khi tìm kiếm",
        "Hiển thị thông báo bắt buộc nhập Required"
    ],
    "Approve_01": [
        "Duyệt (Approve) Bảng giờ ở trạng thái Submitted",
        "Hiển thị Successfully Approved, trạng thái chuyển thành Approved"
    ],
    "Approve_02": [
        "Kiểm tra giao diện Timesheet sau khi được Approve",
        "Nút Approve/Reject bị vô hiệu hóa, bảng giờ chuyển Read-only"
    ],
    "Reject_01": [
        "Từ chối (Reject) Bảng giờ có kèm lý do/Comment",
        "Thông báo Successfully Rejected hiển thị, trạng thái chuyển Rejected"
    ],
    "Reject_02": [
        "Từ chối (Reject) Bảng giờ khi bỏ trống ô Comment",
        "Yêu cầu nhập lý do hoặc xử lý rõ ràng"
    ],
    "Edit_01": [
        "Admin chỉnh sửa ô số giờ trên Timesheet của nhân viên",
        "Lưu thành công, cột Total và tổng tuần tự động tính toán lại"
    ],
    "Edit_02": [
        "Admin thêm dòng Project/Activity mới cho nhân viên",
        "Thêm dòng mới thành công, dữ liệu lưu chính xác"
    ],
    "Edit_03": [
        "Admin xóa dòng công việc khỏi Timesheet của nhân viên",
        "Dòng công việc bị xóa, tổng giờ cập nhật giảm tương ứng"
    ],
    "Edit_04": [
        "Admin sửa số giờ vượt quá 24h/ngày trên bảng giờ nhân viên",
        "Báo lỗi Should not exceed 24 hours, chặn không cho lưu"
    ],
    "Nav_01": [
        "Xem bảng giờ nhân viên ở các tuần trước/sau",
        "Bảng hiển thị chính xác dữ liệu giờ làm việc theo tuần"
    ],
    "Create_01": [
        "Tạo mới Bảng giờ cho nhân viên chưa tự khai báo (Create Timesheet)",
        "Khởi tạo thành công bảng giờ mới, trạng thái lưu dạng nháp"
    ],
    "Log_01": [
        "Kiểm tra lịch sử thao tác (Action Log / Audit Trail)",
        "Hiển thị chính xác người thực hiện, hành động, thời gian và lý do"
    ],
    "Status_01": [
        "Lọc danh sách Timesheet theo trạng thái Submitted",
        "Danh sách chỉ trả về các Timesheet chờ duyệt"
    ],
    "Status_02": [
        "Tra cứu Timesheet ở trạng thái Not Submitted",
        "Hiển thị đúng trạng thái Not Submitted cho phép Admin xem/nhắc nhở"
    ],
    "Reset_01": [
        "Hủy thay đổi khi đang sửa Timesheet của nhân viên",
        "Các ô nhập liệu quay lại giá trị ban đầu, không lưu thay đổi"
    ],
    "Bulk_01": [
        "Kiểm tra duyệt đồng loạt (Bulk Approve)",
        "Tất cả Timesheet được chọn đồng loạt chuyển trạng thái Approved"
    ],
    "Export_01": [
        "Xuất file/In thông tin Timesheet nhân viên",
        "Xuất dữ liệu ra đúng định dạng hoặc mở giao diện in hợp lệ"
    ],
    "Security_01": [
        "Kiểm tra bảo mật URL khi truy cập trực tiếp Timesheet nhân viên",
        "Hệ thống kiểm tra quyền hợp lệ trước khi hiển thị dữ liệu"
    ]
};

const results = [];
const startedAt = new Date().toISOString();
let browser, page, setupError = '';
try {
    browser = await puppeteer.launch({
        headless: process.env.HEADLESS === 'true',
        defaultViewport: { width: 1366, height: 768 },
    });
    page = await browser.newPage();
    await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('input[name="username"]', { visible: true, timeout: 60000 });
    await page.type('input[name="username"]', 'Admin');
    await page.type('input[name="password"]', 'admin123');
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 60000 }),
        page.click('button[type="submit"]'),
    ]);
    if (page.url().includes('/auth/login')) throw new Error('Đăng nhập không thành công');
} catch (e) {
    setupError = `Lỗi môi trường khi đăng nhập: ${e.message}`;
}

const ONLY = process.env.ONLY?.split(',').map(x => x.trim()); // ví dụ ONLY=Reset_01 để retest
for (const [id, [description, expectedOutcome]] of Object.entries(META)) {
    if (ONLY && !ONLY.includes(id)) continue;
    const caseId = `TIME_EMP_${id}`;
    let status = 'UNTESTED', note = 'Chưa viết assertion tự động', screenshot = '';
    const time = new Date().toISOString();
    if (cases[id]) {
        if (setupError) {
            status = 'BLOCKED';
            note = setupError;
        } else {
            try {
                note = await cases[id](page);
                status = 'PASSED';
            } catch (e) {
                status = e instanceof Skipped ? 'SKIPPED' : e instanceof Blocked ? 'BLOCKED' : 'FAILED';
                note = e.message;
            }
            const file = path.join(DIR, `${caseId}.png`);
            try {
                await page.screenshot({ path: file, fullPage: true });
                screenshot = path.relative(process.cwd(), file).replaceAll('\\', '/');
            } catch {}
        }
    }
    results.push({ runId: RUN_ID, originalRunId: ORIGINAL, commit: COMMIT, caseId, description, expectedOutcome, status, note, screenshot, time });
    console.log(`[${status}] ${caseId}: ${note}`);
}

const count = (st) => results.filter(r => r.status === st).length;
const summary = { total: results.length, passed: count('PASSED'), failed: count('FAILED'), blocked: count('BLOCKED'), skipped: count('SKIPPED'), untested: count('UNTESTED') };
const write = (name, data) => fs.writeFileSync(path.join(DIR, name), JSON.stringify(data, null, 2));
write('employee_timesheets_execution_report.json', results);
write('run_info.json', {
    runId: RUN_ID, originalRunId: ORIGINAL, commit: COMMIT, startedAt, finishedAt: new Date().toISOString(),
    fixtures: Object.fromEntries(FIXTURES.map(n => [n, process.env[n] || null])), summary,
});
console.log(summary, `\nBáo cáo: ${DIR}`);
await browser?.close();