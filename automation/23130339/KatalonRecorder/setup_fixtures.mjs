import puppeteer from 'puppeteer';
import fs from 'fs';

const ROOT = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const tag = String(Date.now()).slice(-6);

const browser = await puppeteer.launch({ headless: false, defaultViewport: null });
try {
    const page = await browser.newPage();
    await page.goto(`${ROOT}/auth/login`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('input[name="username"]', { visible: true, timeout: 60000 });
    await page.type('input[name="username"]', 'Admin');
    await page.type('input[name="password"]', 'admin123');
    await Promise.all([
        page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 60000 }),
        page.click('button[type="submit"]'),
    ]);

    // Gọi API của OrangeHRM bằng phiên đăng nhập trên trình duyệt
    async function api(method, url, body) {
        const r = await page.evaluate(async (u, m, b) => {
            const res = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
            return { ok: res.ok, status: res.status, text: await res.text() };
        }, `${ROOT}/api/v2/${url}`, method, body || null);
        if (!r.ok) throw new Error(`${method} ${url} -> ${r.status}: ${r.text.slice(0, 300)}`);
        return JSON.parse(r.text);
    }

    // 1. Nhân viên riêng để test, tránh đụng dữ liệu người khác
    const name = `TramTest${tag}`;
    const emp = (await api('POST', 'pim/employees', { firstName: name, middleName: '', lastName: 'Fixture', employeeId: `T${tag}` })).data.empNumber;
    console.log(`Đã tạo nhân viên ${name} (empNumber ${emp})`);

    // 2. Hai project có activity: một để nhập sẵn, một cho Edit_02 và Create_01
    const usable = [];
    for (const p of (await api('GET', 'time/projects?limit=50')).data) {
        const acts = (await api('GET', `time/project/${p.id}/activities?limit=50`)).data;
        if (acts.length && !usable.some(u => u.name === p.name)) usable.push({ id: p.id, name: p.name, activityId: acts[0].id });
        if (usable.length === 2) break;
    }
    if (usable.length < 2) throw new Error('Demo không có đủ 2 project có activity, hãy tạo thêm trong Time > Project Info');
    const [base, extra] = usable;

    const pageUrl = (date) => `${ROOT}/time/viewTimesheet/employeeId/${emp}?startDate=${date}`;
    const day = (weeksAgo) => new Date(Date.now() - weeksAgo * 7 * 864e5).toISOString().slice(0, 10);

    async function act(id, action) {
        await api('PUT', `time/employees/${emp}/timesheets/${id}`, { action, comment: `fixture ${action}` });
    }
    // 3. Tạo timesheet một tuần, có 1 dòng 01:00, rồi chuyển trạng thái
    async function make(weeksAgo, actions = []) {
        const t = (await api('POST', `time/employees/${emp}/timesheets`, { date: day(weeksAgo) })).data;
        await api('PUT', `time/employees/timesheets/${t.id}/entries`, {
            entries: [{ projectId: base.id, activityId: base.activityId, dates: { [t.startDate]: { duration: '01:00' } } }],
            deletedEntries: [],
        });
        for (const a of actions) await act(t.id, a);
        console.log(`Tuần ${t.startDate}: ${actions.join(' -> ') || 'NOT SUBMITTED'}`);
        return pageUrl(t.startDate);
    }

    const fixtures = {
        EMP_NAME: name,
        EMP_APPROVE_URL: await make(2, ['SUBMIT']),
        EMP_REJECT_URL: await make(3, ['SUBMIT']),
        EMP_REJECT_EMPTY_URL: await make(4, ['SUBMIT']),
        EMP_EDIT_URL: await make(5),
        EMP_PROJECT: extra.name,
        EMP_CREATE_URL: pageUrl(day(10)), // tuần để trống, chưa có timesheet
        EMP_LOG_URL: await make(6, ['SUBMIT', 'REJECT']),
        EMP_NOT_SUBMITTED_URL: await make(7),
    };
    fs.writeFileSync('fixtures.json', JSON.stringify(fixtures, null, 2));
    console.log('Đã ghi fixtures.json');
} catch (e) {
    console.error('Tạo fixture thất bại:', e.message);
    process.exitCode = 1;
} finally {
    await browser.close();
}