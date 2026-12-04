# Điều phối ASM10

## Kiểm thử và tích hợp

| Phạm vi | Tác giả | Đầu vào để chốt |
| --- | --- | --- |
| PIM | Nhựt | Xác nhận 3 quy tắc về ngày và chọn minh chứng demo. |
| Leave | Thành | Xác nhận bộ 75 case, fixture và cleanup, bổ sung minh chứng các defect Leave. |
| Time | Trâm | Chốt 3 lệnh chạy, dependency, fixture riêng và báo cáo theo Case ID. |
| Admin | Linh | Bổ sung Test Cases Job/User, kiểm tra cấu hình fixture, xử lý Blocked và xác nhận cleanup trước khi chạy nhóm. |
| Recruitment | Thắng | Chuẩn bị môi trường Katalon, fixture và 3 suite. Xác nhận 3 Error, 1 Skipped của báo cáo cá nhân và bàn giao JSON/JUnit theo ID. |

Kiểm tra phạm vi bằng `npm run check`. Dùng đúng phiên bản script đã chốt, ghi commit, Run ID, thời gian và dữ liệu thiết lập của lần chạy. Tách Failed do assertion khỏi Blocked do môi trường hoặc fixture. Retest ghi Run ID riêng và liên kết về kết quả gốc.

Mỗi tác giả cập nhật phần của mình trên Google Sheets, thêm ảnh vào cột Evidence và mở PR từ nhánh riêng khi có sửa đổi. Nhóm trưởng kiểm tra output các runner, phối hợp chạy nhóm và liên kết kết quả chung. Mỗi thành viên chuẩn bị demo một script và giải thích một defect đã xác nhận.

## Kết quả đối chiếu

Bản lịch sử ASM8 ngày 13/11 gồm các lần chạy và retest đã gộp theo Case ID. Inventory có 256 case, gồm 150 Pass, 0 Fail, 106 Skipped. Tỷ lệ Pass trong 150 case đã thực thi là 100%, tỷ lệ đã thực thi trên inventory là 58,59%. Tổng thời gian các lượt nguồn là 1 giờ 28 phút 45,682 giây.

Recruitment có ba báo cáo cá nhân riêng với 71 Passed, 3 Error và 1 Skipped. Admin có Blocked do timeout/fixture và báo cleanup thất bại ở một lượt retest Job. Time có các JSON theo mô-đun cần đối chiếu Case ID và phạm vi trước khi gộp. Full Suite ASM10 đang chờ lượt chạy mới của cả nhóm.

## Đối chiếu defect

Bảng ghi 50 mục, mỗi người 10. Có 5 mục chờ làm rõ yêu cầu. Các mục khác gồm 35 New và 10 Confirmed theo trạng thái tác giả. Tổng defect hợp lệ chờ đối chiếu ảnh, tái hiện và trùng nguyên nhân.

| Hành vi quan sát | Ảnh hưởng | Hướng xử lý đề xuất |
| --- | --- | --- |
| PIM lưu mã nhân viên trùng | Kết quả tra cứu theo mã thiếu tính duy nhất | Áp dụng cùng quy tắc duy nhất ở tạo và cập nhật. Thêm kiểm tra hồi quy tra cứu. |
| PIM lưu từ tab cũ ghi đè thay đổi | Mất dữ liệu vừa lưu ở tab khác | Kiểm tra phiên bản bản ghi khi lưu và yêu cầu tải lại nếu có xung đột. |
| PIM chỉ lưu một phần thông tin công việc và hợp đồng | Dữ liệu sau mở lại không khớp một lần Save | Xác thực toàn bộ trước lưu và xác định cách xử lý nếu một phần thất bại. |
| Leave cộng dồn entitlement vượt giới hạn ở form Edit | Không thể sửa lại bản ghi theo cùng quy tắc | Kiểm tra tổng sau cộng dồn bằng cùng giới hạn mà form Edit áp dụng. |
| Recruitment và Leave có tình huống Reset ngày khôi phục giá trị cũ | Người dùng có thể lọc theo ngày đã xóa | Đồng bộ trạng thái nhập của bộ chọn ngày khi Reset và kiểm tra trên hai màn hình. |

Đối chiếu thêm khả năng trùng giữa Recruitment và Leave cho hai hành vi xử lý giờ. Quy tắc nghiệp vụ chưa xác nhận và sự cố môi trường là rủi ro đối với việc chốt số defect và tỷ lệ thực thi.
