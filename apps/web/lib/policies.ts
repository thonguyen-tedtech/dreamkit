import { PRINTING_PACKAGING_DAYS, PRODUCTION_DAYS, SHIPPING_DAYS } from "@dreamkit/shared/lib/orders";
import { COMPANY, formatPhone } from "@/lib/company";

export interface PolicySection {
  readonly heading: string;
  readonly paragraphs?: readonly string[];
  readonly items?: readonly string[];
  /** Rendered as a numbered list (e.g. ordering steps). */
  readonly steps?: readonly { readonly title: string; readonly body: string }[];
}

export interface PolicyPage {
  readonly slug: string;
  readonly title: string;
  /** Short label for navigation. */
  readonly navLabel: string;
  readonly description: string;
  readonly updatedAt: string;
  readonly sections: readonly PolicySection[];
}

const range = ([min, max]: readonly [number, number]) => `${min}–${max}`;
const hotline = formatPhone(COMPANY.phone);

export const POLICY_PAGES: readonly PolicyPage[] = [
  {
    slug: "huong-dan-dat-hang",
    title: "Hướng dẫn đặt hàng",
    navLabel: "Hướng dẫn đặt hàng",
    description: "Các bước đặt áo đấu tại Dreamkit, từ chọn mẫu đến nhận hàng.",
    updatedAt: "23/12/2026",
    sections: [
      {
        heading: "Đặt hàng trên website",
        steps: [
          {
            title: "Chọn mẫu áo",
            body: "Vào Cửa hàng hoặc Catalogue, lọc theo màu và loại sản phẩm, sau đó mở trang chi tiết mẫu bạn thích.",
          },
          {
            title: "Chọn màu, size và số lượng",
            body: "Chọn màu và size cho từng bộ. Bạn có thể ghi thêm tên, số áo hoặc yêu cầu tuỳ chỉnh cho đội.",
          },
          {
            title: "Kiểm tra giỏ hàng",
            body: "Mở giỏ hàng để xem lại sản phẩm, điều chỉnh số lượng và nhập mã giảm giá nếu có.",
          },
          {
            title: "Điền thông tin giao hàng",
            body: "Nhập họ tên, số điện thoại, địa chỉ nhận hàng và chọn phương thức thanh toán. Bạn không cần tạo tài khoản.",
          },
          {
            title: "Xác nhận và lưu mã đơn hàng",
            body: "Sau khi đặt, bạn nhận được mã đơn hàng. Dreamkit sẽ gọi điện hoặc nhắn tin để xác nhận đơn trước khi sản xuất.",
          },
        ],
      },
      {
        heading: "Thời gian xử lý",
        items: [
          `Mẫu có sẵn: in ấn và đóng gói khoảng ${range(PRINTING_PACKAGING_DAYS)} ngày làm việc sau khi xác nhận.`,
          `Mẫu thiết kế riêng: thêm khoảng ${range(PRODUCTION_DAYS)} ngày làm việc cho khâu sản xuất.`,
          `Vận chuyển: khoảng ${range(SHIPPING_DAYS)} ngày tuỳ khu vực.`,
          "Bạn có thể theo dõi từng bước tại trang Tra cứu đơn hàng bằng mã đơn hàng.",
        ],
      },
      {
        heading: "Đặt áo cho đội hoặc thiết kế riêng",
        paragraphs: [
          `Với đơn đội từ 5 bộ hoặc cần thiết kế riêng, hãy liên hệ hotline ${hotline}, Zalo hoặc Fanpage để được tư vấn mẫu, báo giá và ưu đãi phù hợp.`,
        ],
      },
    ],
  },
  {
    slug: "chinh-sach-doi-tra",
    title: "Chính sách đổi trả",
    navLabel: "Chính sách đổi trả",
    description: "Điều kiện, thời hạn và cách thức đổi trả sản phẩm tại Dreamkit.",
    updatedAt: "23/12/2026",
    sections: [
      {
        heading: "Điều kiện đổi trả",
        items: [
          "Đổi trả trong vòng 3 ngày kể từ khi nhận hàng nếu sản phẩm lỗi do nhà sản xuất (in sai, lỗi vải, đường may).",
          "Sản phẩm đổi trả cần còn nguyên tem, nhãn, chưa qua sử dụng hoặc giặt.",
          "Giao sai mẫu, sai màu hoặc sai size so với đơn đã xác nhận cũng được đổi lại.",
        ],
      },
      {
        heading: "Trường hợp không áp dụng",
        items: [
          "Sản phẩm đã tuỳ chỉnh theo yêu cầu riêng (in tên, số áo, logo đội), trừ trường hợp lỗi từ phía Dreamkit.",
          "Sản phẩm đã qua sử dụng, đã giặt hoặc hư hỏng do bảo quản không đúng cách.",
          "Yêu cầu gửi sau thời hạn 3 ngày kể từ khi nhận hàng.",
        ],
      },
      {
        heading: "Cách thức đổi trả",
        steps: [
          {
            title: "Liên hệ Dreamkit",
            body: `Gọi hotline ${hotline} hoặc nhắn Zalo/Fanpage, kèm mã đơn hàng và ảnh chụp sản phẩm lỗi.`,
          },
          {
            title: "Gửi sản phẩm",
            body: "Sau khi yêu cầu được xác nhận, đóng gói sản phẩm kèm đầy đủ tem, nhãn và gửi về theo địa chỉ Dreamkit cung cấp.",
          },
          {
            title: "Nhận sản phẩm mới",
            body: "Dreamkit kiểm tra và gửi sản phẩm thay thế, hoặc hoàn tiền nếu không còn sản phẩm thay thế.",
          },
        ],
      },
      {
        heading: "Chi phí vận chuyển",
        paragraphs: [
          "Chi phí vận chuyển đổi trả do lỗi sản xuất hoặc giao sai được Dreamkit hỗ trợ toàn bộ.",
        ],
      },
    ],
  },
  {
    slug: "chinh-sach-thanh-toan",
    title: "Chính sách thanh toán",
    navLabel: "Chính sách thanh toán",
    description: "Các phương thức thanh toán Dreamkit hỗ trợ khi đặt hàng.",
    updatedAt: "23/12/2026",
    sections: [
      {
        heading: "Thanh toán khi nhận hàng (COD)",
        paragraphs: [
          "Bạn thanh toán bằng tiền mặt cho nhân viên giao hàng khi nhận áo. Vui lòng kiểm tra đúng mẫu, màu, size và số lượng trước khi thanh toán.",
        ],
      },
      {
        heading: "Chuyển khoản ngân hàng",
        paragraphs: [
          "Chuyển khoản trực tuyến trên website sẽ sớm được mở. Hiện tại, với đơn đội hoặc đơn thiết kế riêng cần đặt cọc, Dreamkit sẽ gửi thông tin tài khoản khi xác nhận đơn.",
          "Dreamkit chỉ nhận chuyển khoản vào tài khoản đứng tên doanh nghiệp được thông báo qua hotline hoặc kênh chính thức. Vui lòng ghi mã đơn hàng trong nội dung chuyển khoản.",
        ],
      },
      {
        heading: "Hoá đơn và hoàn tiền",
        items: [
          "Nếu cần hoá đơn, vui lòng ghi chú khi đặt hàng hoặc báo khi Dreamkit gọi xác nhận đơn.",
          "Khoản hoàn tiền (nếu có) được chuyển khoản lại trong vòng 7 ngày làm việc kể từ khi yêu cầu được xác nhận.",
        ],
      },
    ],
  },
  {
    slug: "chinh-sach-bao-mat",
    title: "Chính sách bảo mật",
    navLabel: "Chính sách bảo mật",
    description: "Cách Dreamkit thu thập, sử dụng và bảo vệ thông tin của khách hàng.",
    updatedAt: "23/12/2026",
    sections: [
      {
        heading: "Thông tin chúng tôi thu thập",
        items: [
          "Họ tên, số điện thoại, địa chỉ giao hàng và email (không bắt buộc) bạn nhập khi đặt hàng hoặc gửi yêu cầu liên hệ.",
          "Nội dung đơn hàng: sản phẩm, size, thông tin in tên/số áo và ghi chú.",
          "Giỏ hàng được lưu ngay trên trình duyệt của bạn để không bị mất khi tải lại trang.",
        ],
      },
      {
        heading: "Mục đích sử dụng",
        items: [
          "Xác nhận, sản xuất và giao đơn hàng; liên hệ khi cần làm rõ yêu cầu.",
          "Hỗ trợ tra cứu đơn hàng, đổi trả và chăm sóc khách hàng.",
          "Chúng tôi không bán hoặc trao đổi thông tin cá nhân của bạn cho bên thứ ba.",
        ],
      },
      {
        heading: "Chia sẻ thông tin",
        paragraphs: [
          "Thông tin giao hàng chỉ được chia sẻ với đơn vị vận chuyển ở mức cần thiết để giao đơn, hoặc với cơ quan nhà nước khi có yêu cầu theo quy định pháp luật.",
        ],
      },
      {
        heading: "Lưu trữ và bảo mật",
        paragraphs: [
          "Dữ liệu được lưu trên máy chủ có kiểm soát truy cập; chỉ nhân sự phụ trách đơn hàng mới được xem. Chúng tôi lưu thông tin trong thời gian cần thiết để phục vụ đơn hàng và nghĩa vụ kế toán.",
        ],
      },
      {
        heading: "Quyền của bạn",
        paragraphs: [
          `Bạn có thể yêu cầu xem, chỉnh sửa hoặc xoá thông tin cá nhân của mình bằng cách liên hệ hotline ${hotline}${COMPANY.email ? ` hoặc email ${COMPANY.email}` : ""}.`,
        ],
      },
    ],
  },
];

export function getPolicyPage(slug: string): PolicyPage {
  const page = POLICY_PAGES.find((entry) => entry.slug === slug);
  if (!page) {
    throw new Error(`Unknown policy page "${slug}"`);
  }
  return page;
}
