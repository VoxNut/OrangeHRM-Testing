# Recruitment – Katalon Studio

75 case / 3 suite VAC, CAND, FLOW (25 case/suite). Mở `OrangeHRM_RECRUIT_VAC_KatalonStudio.prj` bằng Katalon Studio **11.6.0**. Báo cáo lịch sử 02/11 ghi 71 Passed, 3 Error và 1 Skipped. Xem mục Report và evidence để đối chiếu bản ASM10 trên Google Sheets. Runner nhóm hiện ghi Recruitment là Skipped.

## Cài đặt và cấu hình

Cài Katalon Studio 11.6.0, Chrome và WebDriver tương thích (Studio Tools → Update WebDrivers nếu cần), quyền ghi thư mục project/output; tài khoản OrangeHRM hợp lệ do operator quản lý. Mở `.prj`, Refresh project và để Studio tạo lại `bin`, `Libs`, `.classpath`, `.project`; không chép Chrome profile hoặc license cá nhân. Không cần Object Repository/Data Files ngoài các source đã bàn giao: locator nằm trong Keywords, CV fixture được ResumeFiles sinh riêng theo execution.

Chọn Profile `default`; giữ `Profiles/default.glbl`, `maintenance/preflight58-plan.json`, `maintenance/workbook75-current.json` đúng bộ SHA. Để `ASM7_ALLOW_PIM_FIXTURE_CREATE=false`; không tạo/xóa Employee. Manager/interviewer phải là active numeric identity đã xác minh; không lấy option đầu tiên hoặc dùng tên giả. Job Title hiện cấu hình `QA Engineer` phải tồn tại thực tế. Không điền mật khẩu vào Profile/README/Git. `cvLimitBytes=0L` cố ý chặn UploadCV_04 đến khi có giới hạn byte chính xác. `phoneValidationConfirmed=false`, `timeFormat` rỗng giữ cơ chế preflight hiện hành; xác minh widget/requirement trước khi đổi.

Khởi động Studio từ môi trường đã đặt biến dưới đây nếu cần; không bắt buộc đường dẫn máy tác giả:

```powershell
$env:ASM7_ALLOW_PIM_FIXTURE_CREATE = 'false'
$env:ASM8_RUN_KIND = 'FIRST_RUN' # hoặc RETEST cho lượt có chủ đích
# Tùy chọn: dùng một thư mục output chuyên biệt trên máy của bạn
# $env:ASM7_EVIDENCE_ROOT = '<absolute-dedicated-output-directory>'
```

Không đặt ASM7_EVIDENCE_ROOT thì project độc lập ghi `evidence/executions/23130299`; khi đặt đúng `automation/23130299_NguyenVanThang_TestScripts/KatalonStudio` trong repository, ghi namespace 23130299 của repo. Relative `asm7OutputDir` resolve theo project; mỗi execution/case có UUID riêng, không ghi đè ảnh. Không trỏ vào namespace thành viên khác. Runtime temp/download/Chrome profile ở `runtime/ASM7/executions/<UUID>` là dữ liệu chạy, không nộp vào Git.

## Chạy có kiểm soát

Task chuẩn bị này không chạy live. Operator chỉ chạy sau khi nhóm cho phép demo writes và kiểm tra prerequisites. Đăng nhập **thủ công** trong browser do execution sở hữu khi SessionGuard yêu cầu; không tự bỏ CAPTCHA hoặc chuyển sang profile Chrome cá nhân. URL deployment chính thức là OrangeHRM Demo: https://opensource-demo.orangehrmlive.com/ (đối chiếu ROOT trong RecruitmentUi khi deployment thay đổi).

Standalone: Test Cases → RECRUIT_VAC/RECRUIT_CAND/RECRUIT_FLOW → chọn đúng case → Run Chrome, Profile default. Listener tạo execution riêng và preflight trước fixture. Suite: Test Suites → `RECRUIT_<VAC|CAND|FLOW>_25_ASC_001_TO_025` → Run Chrome; giữ nguyên thứ tự 25 case, chạy tuần tự trong mỗi suite. Không có suite chung toàn nhóm trong repo hiện tại; không tự gọi ba suite này là full integration. Listener hiện áp dụng mọi TC nên trước khi nhập vào project Katalon có module khác, cần scope listener và review GlobalVariable/helper; chưa được phép gắn trực tiếp vào suite đa thành viên.

FIRST_RUN và RETEST: đặt ASM8_RUN_KIND **trước khi mở Studio**; giữ output của từng execution riêng. Khi thiếu metadata, giữ `UNCLASSIFIED`, không suy ra loại lượt từ timestamp. Không replay Save/Update/Submit/Shortlist/Interview khi outcome uncertain. Candidate81 đang uncertain: chỉ điều tra read-only có kiểm soát, không Save lại. Không chạy lại toàn bộ 75 case để tăng PASS.

## Report và evidence

Kết quả theo Case ID trong Google Sheets chung của ASM10. [Vacancies](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=1942945564) · [Candidates](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=649401835) · [Candidate Workflow](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=2067757775) · [Test Report](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=1068150245).

Lưu report HTML/JUnit và log gốc từ `Reports/` của Katalon. Đối chiếu execution UUID và Case ID khi dùng ảnh hoặc `results.json` bổ sung. [Minh chứng trong repo](../../../evidence/executions/23130299/).

## Kiểm tra offline và giới hạn

Lượt kiểm tra offline ngày 02/11 xác nhận cấu hình preflight và đường dẫn report. Đối chiếu fixture và trạng thái Error/Skipped trên lần chạy sẽ báo cáo. Tham khảo [SMOKE_PLAN](Documentation/SMOKE_PLAN.md) khi retest.
