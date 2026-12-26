import type { Catalog } from "../locale";

const repeatMessages: Catalog = {
  "Repeated experiment views": [
    "Ansichten wiederholter Experimente",
    "Chế độ xem thí nghiệm lặp lại",
  ],
  "Convergence by cell": ["Konvergenz je Zelle", "Hội tụ theo ô"],
  "Running mean and sample SD by planned repetition": [
    "Laufender Mittelwert und Stichproben-SD nach geplanter Wiederholung",
    "Trung bình tích lũy và SD mẫu theo lần lặp dự kiến",
  ],
  "The line shows the cumulative mean. Whiskers show one sample standard deviation from two observations onward. These descriptive interim values do not support stopping early or choosing a favorable repetition.":
    [
      "Die Linie zeigt den kumulativen Mittelwert. Fehlerbalken zeigen ab zwei Beobachtungen eine Stichproben-Standardabweichung. Diese beschreibenden Zwischenwerte rechtfertigen kein vorzeitiges Beenden oder Auswählen günstiger Wiederholungen.",
      "Đường biểu thị trung bình tích lũy. Thanh sai số biểu thị một độ lệch chuẩn mẫu từ hai quan sát trở lên. Các giá trị tạm thời này không biện minh cho việc dừng sớm hay chọn lần lặp thuận lợi.",
    ],
  "All repetition values and running summaries": [
    "Alle Wiederholungswerte und kumulativen Kennzahlen",
    "Mọi giá trị lần lặp và thống kê tích lũy",
  ],
  "Planned repetition": ["Geplante Wiederholung", "Lần lặp dự kiến"],
  "Endpoint fraction": ["Endwertanteil", "Tỷ lệ kết quả cuối"],
  "Running mean": ["Kumulativer Mittelwert", "Trung bình tích lũy"],
  "Sample SD": ["Stichproben-SD", "SD mẫu"],
  "Matched pair differences": ["Gepaarte Differenzen", "Chênh lệch cặp ghép"],
  "Difference by repetition with mean change": [
    "Differenz je Wiederholung mit mittlerer Änderung",
    "Chênh lệch theo lần lặp cùng thay đổi trung bình",
  ],
  "Each point is other cell minus reference for one matched repetition. The horizontal line is the mean change in endpoint fraction units.":
    [
      "Jeder Punkt ist andere Zelle minus Referenz für eine gepaarte Wiederholung. Die horizontale Linie zeigt die mittlere Änderung in Endwertanteilen.",
      "Mỗi điểm là ô kia trừ ô tham chiếu trong một lần lặp ghép cặp. Đường ngang là thay đổi trung bình theo tỷ lệ kết quả cuối.",
    ],
  "Practical threshold": ["Praktische Schwelle", "Ngưỡng thực tiễn"],
  "Choose the smallest effect that would matter in endpoint fraction units. The symmetric range is from negative to positive threshold.":
    [
      "Wählen Sie den kleinsten relevanten Effekt in Endwertanteilen. Der symmetrische Bereich reicht von der negativen bis zur positiven Schwelle.",
      "Chọn mức ảnh hưởng nhỏ nhất có ý nghĩa theo tỷ lệ kết quả cuối. Khoảng đối xứng đi từ ngưỡng âm đến ngưỡng dương.",
    ],
  "Compare the threshold with the existing confidence interval": [
    "Schwelle mit dem bestehenden Konfidenzintervall vergleichen",
    "So sánh ngưỡng với khoảng tin cậy hiện có",
  ],
  "The interval is unavailable": [
    "Das Intervall ist nicht verfügbar",
    "Khoảng tin cậy chưa khả dụng",
  ],
  "The interval is above the positive threshold": [
    "Das Intervall liegt oberhalb der positiven Schwelle",
    "Khoảng tin cậy nằm trên ngưỡng dương",
  ],
  "The interval is below the negative threshold": [
    "Das Intervall liegt unterhalb der negativen Schwelle",
    "Khoảng tin cậy nằm dưới ngưỡng âm",
  ],
  "The interval stays within the practical range": [
    "Das Intervall bleibt innerhalb des praktischen Bereichs",
    "Khoảng tin cậy nằm trong phạm vi thực tiễn",
  ],
  "The interval crosses a practical boundary": [
    "Das Intervall überschreitet eine praktische Grenze",
    "Khoảng tin cậy cắt qua ranh giới thực tiễn",
  ],
  "No paired repetitions are available for this comparison": [
    "Für diesen Vergleich sind keine gepaarten Wiederholungen verfügbar",
    "Không có lần lặp ghép cho so sánh này",
  ],
  "No completed observations are available": [
    "Es sind keine abgeschlossenen Beobachtungen verfügbar",
    "Không có quan sát đã hoàn tất",
  ],
};

export default repeatMessages;
