# Điều phối ASM10

## Kiểm thử và tích hợp

| Phạm vi | Tác giả | Đầu vào để chốt |
| --- | --- | --- |
| PIM | Nhựt | Chọn minh chứng demo và xác nhận tiêu chí đánh giá cho 3 quy tắc ngày đã ghi trong Defect List. |
| Leave | Thành | Xác nhận bộ 75 case, fixture và cleanup, bổ sung minh chứng các defect Leave. |
| Time | Trâm | Chốt 3 lệnh chạy, dependency, fixture riêng và báo cáo theo Case ID. |
| Admin | Linh | Đối chiếu các case Failed, Skipped và kết quả cleanup của ba module trước khi chạy nhóm. |
| Recruitment | Thắng | Đối chiếu fixture và các case Error, Failed, Skipped với report gốc theo Case ID. |

Kiểm tra inventory bằng `npm run check` trước khi chạy runner nhóm. Dùng đúng phiên bản script đã chốt, ghi commit, Run ID, thời gian và dữ liệu thiết lập của lần chạy. Tách Failed do assertion khỏi Blocked do môi trường hoặc fixture. Retest ghi Run ID riêng và liên kết về kết quả gốc.

Mỗi tác giả cập nhật phần của mình trên Google Sheets, chèn ảnh trực tiếp vào ô Note của Test Cases hoặc ô Evidence của Defect List và mở PR từ nhánh riêng khi có sửa đổi. Nhóm trưởng kiểm tra output các runner, phối hợp chạy nhóm và liên kết kết quả chung. Mỗi thành viên chuẩn bị demo một script và giải thích một defect đã xác nhận.

Bảng Test Cases chung bao phủ 15 chức năng. Đối chiếu các ô Input, Actual Output và Note theo báo cáo gốc trước khi chốt. Tab Test Report tổng hợp 366 Case ID từ các lượt của từng thành viên, gồm 306 Pass, 13 Fail, 7 Blocked và 40 Skipped. Tỷ lệ thực thi là 87,16%, tỷ lệ Pass trong 319 case đã thực thi là 95,92%.

## Kết quả kiểm thử

Lượt PIM ngày 04/12 trên OrangeHRM Demo chạy 75 case trong 17 phút 34 giây. Lượt đầu có 74 Pass (98,67%) và 1 Fail (1,33%), không có Skipped. `PIM_EMP_Sort_01` bắt đầu chiều giảm dần ở trang thứ ba, bỏ qua fixture ở trang trước. [PR #32](https://github.com/VoxNut/OrangeHRM-Testing/pull/32) đưa mỗi chiều về trang đầu. Retest case này Pass, nên kết quả mới nhất theo Case ID là 75/75 Pass. Lượt đầu và retest đều xác nhận đã dọn hồ sơ test.

- [PIM ngày 04/12 – HTML, JSON, log và screenshot](https://drive.google.com/file/d/1QG2NH7fpP8Y__doM72BW139_4ke1LXOz/view)
- [Test Report trong bảng chung](https://docs.google.com/spreadsheets/d/1EoeV0Pma09HqQg4znGyLsuH_vyKQ3CM0qMKJEVVxadQ/edit#gid=1068150245)
- [Báo cáo và minh chứng lịch sử ASM8](https://drive.google.com/file/d/1KL3GN2c2tePTv-SP_q-r0EDa4B3PwoLh/view)

Bản lịch sử ASM8 ngày 13/11 gồm các lần chạy và retest đã gộp theo Case ID. Inventory có 256 case, gồm 150 Pass, 0 Fail, 106 Skipped. Tỷ lệ Pass trong 150 case đã thực thi là 100%, tỷ lệ đã thực thi trên inventory là 58,59%. Tổng thời gian các lượt nguồn là 1 giờ 28 phút 45,682 giây.

Lượt đầu Leave có 72/75 Pass. Ba case cấu hình loại phép gặp timeout khi script điều hướng trong lúc ứng dụng tự chuyển trang sau Save. Retest cả ba đều Pass sau khi đổi sang chờ URL ổn định. PIM từng gặp lỗi đối chiếu gợi ý tên và sắp xếp ở ASM8, hai case Pass sau khi sửa điều kiện chờ và đối chiếu.

Các kết quả cá nhân dưới đây thuộc các lượt khác nhau. Full Suite ASM10 đang chờ lượt chạy mới của cả nhóm.

| Phạm vi | Báo cáo nguồn | Điểm cần rà soát |
| --- | --- | --- |
| Recruitment | Bảng kết quả theo Case ID tổng hợp từ nhiều lần chạy có 68 Pass, 1 Fail, 5 Blocked (Katalon Error) và 1 Skipped | Khi đối chiếu phải dùng đúng Run ID và report gốc. |
| Admin | Struct 12 Pass, 3 Fail, 10 Skipped. Job 10 Pass, 3 Fail, 12 Skipped. User 11 Pass, 14 Skipped. Cả ba lượt ghi 0 Blocked. | Đối chiếu lý do Fail/Skipped từng case trong report. [STRUCT](../evidence/executions/23130171/ADM_STRUCT/summary.json) · [JOB](../evidence/executions/23130171/ADM_JOB/summary.json) · [USER](../evidence/executions/23130171/ADM_USER/summary.json). |
| Time Attendance | [JSON Attendance](../test-data/time/test_execution_report.json) ghi 21 Pass và 4 Fail | Xác nhận lỗi assertion với ảnh và log, khớp đúng 25 ID. |
| Time My Timesheets | 19 Pass, 2 Fail trong 21 case | [JSON lượt MY-1796417932298](../evidence/executions/23130339/Time_MY/MY-1796417932298/my_timesheets_execution_report.json). |
| Time Employee Timesheets | 17 Pass, 3 Skipped trong 20 case | [JSON lượt EMP-1796417042063](../evidence/executions/23130339/Time_EMP/EMP-1796417042063/employee_timesheets_execution_report.json). |

## Đối chiếu defect

Bảng ghi 50 mục, mỗi người 10. Có 5 mục chờ làm rõ yêu cầu. Các mục khác gồm 35 New và 10 Confirmed theo trạng thái tác giả. Tổng defect hợp lệ chờ đối chiếu ảnh, tái hiện và trùng nguyên nhân.

Ba tiêu chí nghiệp vụ đề xuất cho PIM là Date of Birth ≤ ngày kiểm thử, License Expiry Date ≥ Date of Birth và Joined Date ≥ Date of Birth. Nếu vi phạm, kỳ vọng Save báo lỗi và giữ dữ liệu đã lưu. Các hành vi đã quan sát có ảnh và log trong [Group01_Defects](https://docs.google.com/spreadsheets/d/1xRFrdtFKcLQT26syQnYhBbfWEGG9LjVtM1unTna5i9w/edit#gid=963001177). Tài liệu OrangeHRM mô tả [Personal Details](https://help.orangehrm.com/hc/en-us/articles/41367734125977-How-to-access-the-Employee-Management) và cách sử dụng [Joined Date](https://help.orangehrm.com/hc/en-us/articles/5183067544345-How-to-view-employee-profile-information). Ba mục giữ `Needs clarification` trong khi chờ xác nhận áp dụng các tiêu chí này cho Demo 5.9.

Mức độ do người báo cáo ghi gồm 1 Critical, 12 High, 25 Medium và 12 Low. Phân loại theo chức năng và nhóm lỗi nằm trong tab Rà soát ASM10 của Google Sheets. Mục timeout runner đang được xem như sự cố thực thi và cần có tiêu chí hiệu năng cùng bằng chứng độc lập để đánh giá lại.

| Hành vi quan sát | Ảnh hưởng | Hướng xử lý đề xuất |
| --- | --- | --- |
| PIM lưu mã nhân viên trùng | Kết quả tra cứu theo mã thiếu tính duy nhất | Áp dụng cùng quy tắc duy nhất ở tạo và cập nhật. Thêm kiểm tra hồi quy tra cứu. |
| PIM lưu từ tab cũ ghi đè thay đổi | Mất dữ liệu vừa lưu ở tab khác | Kiểm tra phiên bản bản ghi khi lưu và yêu cầu tải lại nếu có xung đột. |
| PIM chỉ lưu một phần thông tin công việc và hợp đồng | Dữ liệu sau mở lại không khớp một lần Save | Xác thực toàn bộ trước lưu và xác định cách xử lý nếu một phần thất bại. |
| Leave cộng dồn entitlement vượt giới hạn ở form Edit | Không thể sửa lại bản ghi theo cùng quy tắc | Kiểm tra tổng sau cộng dồn bằng cùng giới hạn mà form Edit áp dụng. |
| Recruitment và Leave có tình huống Reset ngày khôi phục giá trị cũ | Người dùng có thể lọc theo ngày đã xóa | Đồng bộ trạng thái nhập của bộ chọn ngày khi Reset và kiểm tra trên hai màn hình. |

Đối chiếu thêm khả năng trùng giữa Recruitment và Leave cho hai hành vi xử lý giờ. Quy tắc nghiệp vụ chưa xác nhận và sự cố môi trường là rủi ro đối với việc chốt số defect và tỷ lệ thực thi.
