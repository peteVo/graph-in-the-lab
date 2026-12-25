import type { Catalog } from "../locale";

/** Copy shared by the biology and graph learning panels. English is the key so
 * untranslated panels continue to render exactly as they did before M40. */
const scienceMessages = {
  "Installed · PyTorch {torch} · PyG {pyg}": [
    "Installiert · PyTorch {torch} · PyG {pyg}",
    "Đã cài đặt · PyTorch {torch} · PyG {pyg}",
  ],
  " · Held {node} = {value}": [
    " · Festgehalten bei {node} = {value}",
    " · Cố định {node} = {value}",
  ],
  " or ": [" oder ", " hoặc "],
  "Biology sources": ["Biologiequellen", "Nguồn sinh học"],
  "Boolean circuits": ["Boolesche Schaltkreise", "Mạch Boolean"],
  "Pathway balance": ["Stoffwechselwegbilanz", "Cân bằng đường chuyển hóa"],
  "Food webs": ["Nahrungsnetze", "Lưới thức ăn"],
  "Biology tools": ["Biologiewerkzeuge", "Công cụ sinh học"],
  "Close biology": ["Biologie schließen", "Đóng sinh học"],
  "Protein names or IDs": ["Proteinnamen oder IDs", "Tên protein hoặc ID"],
  "Functional associations with evidence channels and combined confidence.": [
    "Funktionelle Zusammenhänge mit Evidenzkanälen und kombinierter Sicherheit.",
    "Các mối liên hệ chức năng cùng kênh bằng chứng và độ tin cậy tổng hợp.",
  ],
  "Official gene symbols": ["Offizielle Gensymbole", "Ký hiệu gen chính thức"],
  "Experimental observations with separate evidence and publication records. Live access needs a key in the API environment.":
    [
      "Experimentelle Beobachtungen mit getrennten Evidenz- und Publikationsangaben. Für den Livezugriff ist ein Schlüssel in der API-Umgebung nötig.",
      "Quan sát thực nghiệm có hồ sơ bằng chứng và công bố riêng. Truy cập trực tiếp cần khóa trong môi trường API.",
    ],
  "Primary accessions": ["Primäre Zugangscodes", "Mã truy cập chính"],
  "Protein annotations without sequences or inferred links.": [
    "Proteinannotationen ohne Sequenzen oder abgeleitete Verknüpfungen.",
    "Chú giải protein không kèm trình tự hoặc liên kết suy luận.",
  ],
  "Pathway ID": ["Stoffwechselweg-ID", "ID đường chuyển hóa"],
  "Directed links from a parent pathway to the events it contains.": [
    "Gerichtete Verknüpfungen von einem übergeordneten Stoffwechselweg zu seinen Ereignissen.",
    "Liên kết có hướng từ đường chuyển hóa cha đến các sự kiện bên trong.",
  ],
  "Cached result": [
    "Zwischengespeichertes Ergebnis",
    "Kết quả đã lưu bộ nhớ đệm",
  ],
  "Public records": ["Öffentliche Datensätze", "Hồ sơ công khai"],
  "Offline example": ["Offline-Beispiel", "Ví dụ ngoại tuyến"],
  "Example context · ": ["Beispielkontext · ", "Ngữ cảnh ví dụ · "],
  "Source and identifier mapping": [
    "Quelle und Zuordnung der Kennungen",
    "Nguồn và ánh xạ mã định danh",
  ],
  "Provider response sequence": [
    "Antwortfolge des Anbieters",
    "Chuỗi phản hồi từ nhà cung cấp",
  ],
  "Original example before metadata": [
    "Ursprüngliches Beispiel vor Metadaten",
    "Ví dụ gốc trước khi có siêu dữ liệu",
  ],
  "Identifier mapping": ["Zuordnung der Kennungen", "Ánh xạ mã định danh"],
  Input: ["Eingabe", "Đầu vào"],
  "Record ID": ["Datensatz-ID", "ID hồ sơ"],
  Label: ["Bezeichnung", "Nhãn"],
  "Evidence and confidence": [
    "Evidenz und Sicherheit",
    "Bằng chứng và độ tin cậy",
  ],
  "Evidence records": ["Evidenzdatensätze", "Hồ sơ bằng chứng"],
  From: ["Von", "Từ"],
  To: ["Nach", "Đến"],
  Evidence: ["Evidenz", "Bằng chứng"],
  Confidence: ["Sicherheit", "Độ tin cậy"],
  Publication: ["Publikation", "Công bố"],
  Unscored: ["Nicht bewertet", "Chưa chấm điểm"],
  "Could not load records.": [
    "Datensätze konnten nicht geladen werden.",
    "Không thể tải hồ sơ.",
  ],
  "Explore current graph": [
    "Aktuellen Graphen untersuchen",
    "Khám phá đồ thị hiện tại",
  ],
  Database: ["Datenbank", "Cơ sở dữ liệu"],
  Organism: ["Organismus", "Sinh vật"],
  "Human · 9606": ["Mensch · 9606", "Người · 9606"],
  "Mouse · 10090": ["Maus · 10090", "Chuột · 10090"],
  "Use live source": ["Live-Quelle verwenden", "Dùng nguồn trực tiếp"],
  "Only public identifiers and the organism selection go to {provider} ({terms}). Results are cached for 15 minutes. Keep private data out of this field.":
    [
      "Nur öffentliche Kennungen und die Organismusauswahl werden an {provider} ({terms}) übermittelt. Ergebnisse werden 15 Minuten gespeichert. Keine privaten Daten eingeben.",
      "Chỉ mã định danh công khai và lựa chọn sinh vật được gửi đến {provider} ({terms}). Kết quả được lưu trong 15 phút. Không nhập dữ liệu riêng tư vào đây.",
    ],
  "Comma-separated identifiers": [
    "Durch Kommas getrennte Kennungen",
    "Mã định danh cách nhau bằng dấu phẩy",
  ],
  "The offline example uses fictional records. It makes no external requests.":
    [
      "Das Offline-Beispiel verwendet fiktive Datensätze und sendet keine externen Anfragen.",
      "Ví dụ ngoại tuyến dùng hồ sơ hư cấu và không gửi yêu cầu ra bên ngoài.",
    ],
  "Loading…": ["Wird geladen …", "Đang tải…"],
  "Preview example": ["Beispielvorschau", "Xem trước ví dụ"],
  "Cancel preview": ["Vorschau abbrechen", "Hủy xem trước"],
  "Explore interactions": ["Interaktionen untersuchen", "Khám phá tương tác"],
  "Use this graph": ["Diesen Graphen verwenden", "Dùng đồ thị này"],
  "Previous step": ["Vorheriger Schritt", "Bước trước"],
  "Current circuit state": [
    "Aktueller Schaltkreiszustand",
    "Trạng thái mạch hiện tại",
  ],
  "Step {step} · {state}": [
    "Schritt {step} · {state}",
    "Bước {step} · {state}",
  ],
  "Next step": ["Nächster Schritt", "Bước tiếp"],
  "Circuit step": ["Schaltkreisschritt", "Bước mạch"],
  "Sampled path": ["Abgetasteter Pfad", "Đường đi được lấy mẫu"],
  "Attractors across all {count} states": [
    "Attraktoren über alle {count} Zustände",
    "Các điểm hút trong toàn bộ {count} trạng thái",
  ],
  "Circuit attractors": ["Schaltkreisattraktoren", "Điểm hút của mạch"],
  States: ["Zustände", "Trạng thái"],
  Type: ["Typ", "Loại"],
  "Reachable from {state}": ["Von {state} erreichbar", "Có thể đến từ {state}"],
  "Fixed point": ["Fixpunkt", "Điểm cố định"],
  Cycle: ["Zyklus", "Chu trình"],
  "Recurrent set": ["Rekurrente Menge", "Tập hồi quy"],
  Yes: ["Ja", "Có"],
  No: ["Nein", "Không"],
  "All state transitions": [
    "Alle Zustandsübergänge",
    "Tất cả chuyển trạng thái",
  ],
  "Circuit transitions": ["Schaltkreisübergänge", "Chuyển trạng thái mạch"],
  "Possible next states": [
    "Mögliche Folgezustände",
    "Trạng thái tiếp theo có thể",
  ],
  "Download circuit report": [
    "Schaltkreisbericht herunterladen",
    "Tải báo cáo mạch",
  ],
  "Use signed graph": [
    "Vorzeichenbehafteten Graphen verwenden",
    "Dùng đồ thị có dấu",
  ],
  "Explore a fictional model of gene regulation. Bits follow {letters} in order. A 1 means on. Holding a switch overrides its initial value and every update. Steps have no biological time scale.":
    [
      "Untersuche ein fiktives Modell der Genregulation. Bits folgen der Reihenfolge {letters}. 1 bedeutet an. Ein festgehaltener Schalter überschreibt Anfangswert und alle Aktualisierungen. Schritte haben keine biologische Zeitskala.",
      "Khám phá mô hình điều hòa gen hư cấu. Các bit theo thứ tự {letters}. 1 nghĩa là bật. Giữ công tắc sẽ ghi đè giá trị ban đầu và mọi lần cập nhật. Bước không tương ứng với thời gian sinh học.",
    ],
  Circuit: ["Schaltkreis", "Mạch"],
  "Mutual inhibition": ["Gegenseitige Hemmung", "Ức chế lẫn nhau"],
  "Negative feedback": ["Negative Rückkopplung", "Phản hồi âm"],
  "Two inputs": ["Zwei Eingänge", "Hai đầu vào"],
  "Update rule": ["Aktualisierungsregel", "Quy tắc cập nhật"],
  Synchronous: ["Synchron", "Đồng bộ"],
  Asynchronous: ["Asynchron", "Bất đồng bộ"],
  "Initial state": ["Anfangszustand", "Trạng thái ban đầu"],
  "Hold switch": ["Schalter festhalten", "Giữ công tắc"],
  None: ["Keine", "Không"],
  Steps: ["Schritte", "Số bước"],
  "Run circuit": ["Schaltkreis ausführen", "Chạy mạch"],
  "Update all switches together from the same state.": [
    "Alle Schalter werden gleichzeitig aus demselben Zustand aktualisiert.",
    "Cập nhật tất cả công tắc cùng lúc từ một trạng thái.",
  ],
  "Pick one switch uniformly from those that would change. The seed selects one path.":
    [
      "Wähle gleichverteilt einen der Schalter, die sich ändern würden. Der Startwert bestimmt einen Pfad.",
      "Chọn đều một công tắc trong số các công tắc sẽ đổi. Giá trị seed chọn một đường đi.",
    ],
  "A fixed point repeats.": [
    "Ein Fixpunkt wiederholt sich.",
    "Điểm cố định sẽ lặp lại.",
  ],
  "Download ecology report": [
    "Ökologiebericht herunterladen",
    "Tải báo cáo sinh thái",
  ],
  "Use ecology graph": ["Ökologiegraph verwenden", "Dùng đồ thị sinh thái"],
  "Remove in round 0": ["In Runde 0 entfernen", "Loại bỏ ở vòng 0"],
  "Compare removals": ["Entfernungen vergleichen", "So sánh loại bỏ"],
  "Food web diversity": ["Nahrungsnetzvielfalt", "Đa dạng lưới thức ăn"],
  Scenario: ["Szenario", "Kịch bản"],
  Richness: ["Artenzahl", "Độ phong phú"],
  Persistence: ["Persistenz", "Tính tồn tại"],
  "Shannon diversity (nats)": [
    "Shannon-Diversität (Nats)",
    "Đa dạng Shannon (nat)",
  ],
  "After removals": ["Nach Entfernungen", "Sau khi loại bỏ"],
  Reference: ["Referenz", "Tham chiếu"],
  Undefined: ["Nicht definiert", "Không xác định"],
  "Persistence uses the six original species as its denominator. Shannon diversity uses the unchanged abundance indices of survivors.":
    [
      "Für die Persistenz dienen die sechs ursprünglichen Arten als Nenner. Die Shannon-Diversität verwendet die unveränderten Häufigkeitsindizes der Überlebenden.",
      "Tính tồn tại dùng sáu loài ban đầu làm mẫu số. Đa dạng Shannon dùng chỉ số độ phong phú không đổi của các loài còn lại.",
    ],
  "Losses by round": ["Verluste je Runde", "Mất loài theo vòng"],
  "Secondary loss": ["Sekundärverlust", "Mất thứ cấp"],
  "Primary removal": ["Primäre Entfernung", "Loại bỏ ban đầu"],
  "No species lost.": ["Keine Art verloren.", "Không có loài nào mất."],
  "Species and diet": ["Arten und Nahrung", "Loài và thức ăn"],
  Species: ["Art", "Loài"],
  Role: ["Rolle", "Vai trò"],
  Food: ["Nahrung", "Thức ăn"],
  "Abundance index": ["Häufigkeitsindex", "Chỉ số độ phong phú"],
  Outcome: ["Ergebnis", "Kết quả"],
  "The graph keeps all six species and labels the outcome on each node. A missing food source is the only cause of secondary losses in this exercise.":
    [
      "Der Graph enthält alle sechs Arten und kennzeichnet das Ergebnis an jedem Knoten. In dieser Übung entstehen Sekundärverluste nur durch fehlende Nahrungsquellen.",
      "Đồ thị giữ cả sáu loài và gắn kết quả lên từng nút. Trong bài tập này, mất nguồn thức ăn là nguyên nhân duy nhất gây mất loài thứ cấp.",
    ],
  "Relative abundance over model time": [
    "Relative Häufigkeit im Modellverlauf",
    "Độ phong phú tương đối theo thời gian mô hình",
  ],
  "Prey and predator abundances over time, compared with the equilibrium of one":
    [
      "Beute- und Räuberhäufigkeit im Zeitverlauf im Vergleich zum Gleichgewicht bei eins",
      "Độ phong phú con mồi và kẻ săn mồi theo thời gian, so với cân bằng bằng một",
    ],
  "Selected populations": ["Ausgewählte Populationen", "Quần thể đã chọn"],
  "Population sample": ["Populationsstichprobe", "Mẫu quần thể"],
  "Equations and all {count} samples": [
    "Gleichungen und alle {count} Stichproben",
    "Phương trình và toàn bộ {count} mẫu",
  ],
  "Population samples": ["Populationsstichproben", "Mẫu quần thể"],
  Time: ["Zeit", "Thời gian"],
  Prey: ["Beute", "Con mồi"],
  Predator: ["Räuber", "Kẻ săn mồi"],
  "Ecology exercise": ["Ökologieübung", "Bài tập sinh thái"],
  "Removal cascade": ["Entfernungskaskade", "Chuỗi loại bỏ"],
  "Predator and prey": ["Räuber und Beute", "Kẻ săn mồi và con mồi"],
  "Compare populations": ["Populationen vergleichen", "So sánh quần thể"],
  "Graph learning": ["Graphlernen", "Học đồ thị"],
  Baselines: ["Basisverfahren", "Mô hình cơ sở"],
  Embeddings: ["Einbettungen", "Embedding"],
  "Neural networks": ["Neuronale Netze", "Mạng nơ-ron"],
  Navigation: ["Navigation", "Điều hướng"],
  "Causal graphs": ["Kausalgraphen", "Đồ thị nhân quả"],
  "Learning task": ["Lernaufgabe", "Nhiệm vụ học"],
  "Loading causal graphs…": [
    "Kausalgraphen werden geladen …",
    "Đang tải đồ thị nhân quả…",
  ],
  "Loading navigation…": ["Navigation wird geladen …", "Đang tải điều hướng…"],
  "Loading training tools…": [
    "Trainingswerkzeuge werden geladen …",
    "Đang tải công cụ huấn luyện…",
  ],
  "Evaluation split": ["Evaluierungsaufteilung", "Phân chia đánh giá"],
  "Validation scores": ["Validierungswerte", "Điểm xác thực"],
  "Show test scores": ["Testwerte anzeigen", "Hiện điểm kiểm tra"],
  "Test scores": ["Testwerte", "Điểm kiểm tra"],
  Accuracy: ["Genauigkeit", "Độ chính xác"],
  "Macro F1": ["Makro-F1", "Macro F1"],
  Nodes: ["Knoten", "đỉnh"],
  Feature: ["Merkmal", "Đặc trưng"],
  Mean: ["Mittelwert", "Trung bình"],
  Divisor: ["Divisor", "Số chia"],
  "Compare embeddings": ["Einbettungen vergleichen", "So sánh embedding"],
  "Compare baselines": ["Basisverfahren vergleichen", "So sánh mô hình cơ sở"],
  Spectral: ["Spektral", "Phổ"],
  "Walk contexts": ["Laufkontexte", "Ngữ cảnh bước đi"],
  "Flat projection": ["Flache Projektion", "Phép chiếu phẳng"],
  "Preview and export": ["Vorschau und Export", "Xem trước và xuất"],
  "Projected coordinates": ["Projizierte Koordinaten", "Tọa độ chiếu"],
  "Download vectors CSV": ["Vektor-CSV herunterladen", "Tải CSV vector"],
  "Download comparison JSON": [
    "Vergleichs-JSON herunterladen",
    "Tải JSON so sánh",
  ],
  "New training run": ["Neuer Trainingslauf", "Lần huấn luyện mới"],
  "Node classification": ["Knotenklassifikation", "Phân loại nút"],
  "Link prediction": ["Kantenprognose", "Dự đoán liên kết"],
  "Graph classification": ["Graphklassifikation", "Phân loại đồ thị"],
  "Train autoencoder": ["Autoencoder trainieren", "Huấn luyện autoencoder"],
  "Train classifier": ["Klassifikator trainieren", "Huấn luyện bộ phân loại"],
  "Checking installed ML packages…": [
    "Installierte ML-Pakete werden geprüft …",
    "Đang kiểm tra gói ML đã cài…",
  ],
  "Training cancelled.": ["Training abgebrochen.", "Đã hủy huấn luyện."],
  "Cross-entropy by epoch": [
    "Kreuzentropie je Epoche",
    "Entropy chéo theo epoch",
  ],
  "Inspect loss history": ["Verlustverlauf ansehen", "Xem lịch sử loss"],
  "Loss history": ["Verlustverlauf", "Lịch sử loss"],
  Epoch: ["Epoche", "Epoch"],
  Train: ["Training", "Huấn luyện"],
  "Inspect {part} predictions": [
    "{part}-Prognosen ansehen",
    "Xem dự đoán {part}",
  ],
  "Classifier predictions": ["Klassifikatorprognosen", "Dự đoán bộ phân loại"],
  "Download checkpoint and scores": [
    "Checkpoint und Werte herunterladen",
    "Tải checkpoint và điểm",
  ],
  "Use training graph": ["Trainingsgraph verwenden", "Dùng đồ thị huấn luyện"],
  "Use selected graph": [
    "Ausgewählten Graphen verwenden",
    "Dùng đồ thị đã chọn",
  ],
  Edges: ["Kanten", "Cạnh"],
  Dataset: ["Datensatz", "Tập dữ liệu"],
  "Split protocol": ["Aufteilungsverfahren", "Giao thức chia tập"],
  Inductive: ["Induktiv", "Quy nạp"],
  Transductive: ["Transduktiv", "Truyền dẫn"],
  "Split seed": ["Aufteilungs-Seed", "Seed chia tập"],
  "Clustered blocks": ["Gruppierte Blöcke", "Khối phân cụm"],
  "Cross-group blocks": ["Gruppenübergreifende Blöcke", "Khối xuyên nhóm"],
  "Training majority": [
    "Trainingsmehrheit",
    "Nhãn phổ biến trong tập huấn luyện",
  ],
  "Neighbor vote": ["Nachbarabstimmung", "Bỏ phiếu láng giềng"],
  "Nearest centroid": ["Nächster Schwerpunkt", "Tâm gần nhất"],
  Dimensions: ["Dimensionen", "Số chiều"],
  Clusters: ["Cluster", "Cụm"],
  "Return p": ["Rückkehr p", "Xác suất quay lại p"],
  "Explore q": ["Erkundung q", "Xác suất khám phá q"],
  ID: ["ID", "ID"],
  Group: ["Gruppe", "Nhóm"],
  PC1: ["PC1", "PC1"],
  PC2: ["PC2", "PC2"],
  Cluster: ["Cluster", "Cụm"],
  "% of variance shown": [
    "% der dargestellten Varianz",
    "% phương sai được hiển thị",
  ],
  isolated: ["isoliert", "cô lập"],
  "Adjusted Rand": ["Adjustierter Rand", "Rand hiệu chỉnh"],
  "Normalized mutual information": [
    "Normalisierte gegenseitige Information",
    "Thông tin tương hỗ chuẩn hóa",
  ],
  "K-means uses all {count} dimensions. Each plot has its own axes and group numbers. Both scores measure agreement between partitions. A score of 1 means perfect agreement. Inertia depends on scale and cannot rank these methods.":
    [
      "K-Means verwendet alle {count} Dimensionen. Jedes Diagramm hat eigene Achsen und Gruppennummern. Beide Werte messen die Übereinstimmung der Partitionen. Ein Wert von 1 bedeutet perfekte Übereinstimmung. Die Trägheit hängt von der Skalierung ab und kann diese Methoden nicht ordnen.",
      "K-means dùng cả {count} chiều. Mỗi biểu đồ có trục và số nhóm riêng. Hai điểm số đo mức độ đồng thuận giữa các phân hoạch. Điểm 1 nghĩa là đồng thuận hoàn hảo. Quán tính phụ thuộc tỷ lệ và không thể xếp hạng các phương pháp này.",
    ],
  "Inspect {method} coordinates": [
    "{method}-Koordinaten ansehen",
    "Xem tọa độ {method}",
  ],
  Selected: ["ausgewählt", "đã chọn"],
  selected: ["ausgewählt", "đã chọn"],
  "Checkpoint at epoch {epoch}": [
    "Checkpoint bei Epoche {epoch}",
    "Checkpoint tại epoch {epoch}",
  ],
  "Training and validation loss. Lowest validation loss {loss} at epoch {epoch}":
    [
      "Trainings- und Validierungsverlust. Niedrigster Validierungsverlust {loss} bei Epoche {epoch}",
      "Loss huấn luyện và xác thực. Loss xác thực thấp nhất {loss} tại epoch {epoch}",
    ],
  Validation: ["Validierung", "Xác thực"],
  Test: ["Test", "Kiểm tra"],
  Actual: ["Tatsächlich", "Thực tế"],
  Prediction: ["Prognose", "Dự đoán"],
  activates: ["aktiviert", "kích hoạt"],
  inhibits: ["hemmt", "ức chế"],
  on: ["an", "bật"],
  off: ["aus", "tắt"],
  "{description}. State {state}": [
    "{description}. Zustand {state}",
    "{description}. Trạng thái {state}",
  ],
  "{remain} of {total} species remain. {survivors}": [
    "{remain} von {total} Arten verbleiben. {survivors}",
    "Còn lại {remain} trên {total} loài. {survivors}",
  ],
  "At equilibrium both populations stay at 1. Change their initial abundances and compare the two curves with that dotted reference. All four Lotka–Volterra coefficients equal one. This model has no removal rounds.":
    [
      "Im Gleichgewicht bleiben beide Populationen bei 1. Ändere ihre Anfangshäufigkeiten und vergleiche die Kurven mit der gepunkteten Referenz. Alle vier Lotka-Volterra-Koeffizienten sind 1. Dieses Modell hat keine Entfernungsrunden.",
      "Ở trạng thái cân bằng, cả hai quần thể giữ mức 1. Thay đổi độ phong phú ban đầu và so sánh hai đường cong với đường tham chiếu chấm. Cả bốn hệ số Lotka–Volterra đều bằng 1. Mô hình này không có vòng loại bỏ.",
    ],
  "Associations do not establish causation.": [
    "Zusammenhänge belegen keine Kausalität.",
    "Mối liên hệ không chứng minh quan hệ nhân quả.",
  ],
  Source: ["Quelle", "Nguồn"],
  "License terms": ["Lizenzbedingungen", "Điều khoản giấy phép"],
  "Each set contains states that can reach one another and have no exit. Reachable means at least one path can enter the set. The displayed path shows one run.":
    [
      "Jede Menge enthält Zustände, die einander erreichen können, und hat keinen Ausgang. Erreichbar bedeutet, dass mindestens ein Pfad in die Menge führt. Der angezeigte Pfad zeigt einen Lauf.",
      "Mỗi tập gồm các trạng thái có thể đến được nhau và không có lối ra. Có thể đến nghĩa là có ít nhất một đường đi vào tập. Đường hiển thị minh họa một lần chạy.",
    ],
  Seed: ["Seed", "Seed"],
  Inertia: ["Trägheit", "Quán tính"],
  "The CSV contains the selected vectors. JSON includes both graphs with source labels, settings and hashes.":
    [
      "Die CSV enthält die ausgewählten Vektoren. Das JSON enthält beide Graphen mit Quellenbezeichnungen, Einstellungen und Hashes.",
      "CSV chứa các vector đã chọn. JSON gồm cả hai đồ thị cùng nhãn nguồn, cài đặt và mã băm.",
    ],
  "Reed feeds Snail, Moss feeds Mite, and Snail feeds Darter. Skimmer eats either grazer. Each round, all consumers that lost their last food source disappear together. Producers need no prey.":
    [
      "Schilf ernährt Schnecken, Moos ernährt Milben und Schnecken ernähren Stichlinge. Der Wasserläufer frisst beide Pflanzenfresser. In jeder Runde verschwinden gleichzeitig alle Verbraucher, die ihre letzte Nahrungsquelle verloren haben. Produzenten brauchen keine Beute.",
      "Cây sậy nuôi ốc, rêu nuôi mạt và ốc nuôi cá nhỏ. Bọ nước ăn một trong hai loài ăn cỏ. Mỗi vòng, mọi loài tiêu thụ mất nguồn thức ăn cuối cùng sẽ biến mất cùng lúc. Sinh vật sản xuất không cần con mồi.",
    ],
  "Time {time}": ["Zeit {time}", "Thời gian {time}"],
  "Initial prey": ["Anfangsbeute", "Con mồi ban đầu"],
  "Initial predator": ["Anfangsräuber", "Kẻ săn mồi ban đầu"],
  "(solid)": ["(durchgezogen)", "(nét liền)"],
  "(dashed)": ["(gestrichelt)", "(nét đứt)"],
  "Maximum absolute deviation from equilibrium · Prey {prey} · Predator {predator}":
    [
      "Maximale absolute Abweichung vom Gleichgewicht · Beute {prey} · Räuber {predator}",
      "Độ lệch tuyệt đối tối đa khỏi cân bằng · Con mồi {prey} · Kẻ săn mồi {predator}",
    ],
  "Model score": ["Modellwert", "Điểm mô hình"],
  "GCN autoencoder": ["GCN-Autoencoder", "Autoencoder GCN"],
  "Common neighbors": ["Gemeinsame Nachbarn", "Láng giềng chung"],
  Jaccard: ["Jaccard", "Jaccard"],
  "Link ranking": ["Kantenrangfolge", "Xếp hạng liên kết"],
  Method: ["Methode", "Phương pháp"],
  "Avg. precision": ["Mittlere Präzision", "Độ chính xác trung bình"],
  "Pooled GCN": ["Gepooltes GCN", "GCN gộp"],
  "Max degree": ["Maximaler Grad", "Bậc tối đa"],
  Majority: ["Mehrheit", "Đa số"],
  "Graph classification scores": [
    "Graphklassifikationswerte",
    "Điểm phân loại đồ thị",
  ],
  "Link reconstruction": ["Kantenrekonstruktion", "Tái tạo liên kết"],
  completed: ["abgeschlossen", "hoàn tất"],
  "60 graphs · 36 train · 12 validation · 12 test": [
    "60 Graphen · 36 Training · 12 Validierung · 12 Test",
    "60 đồ thị · 36 huấn luyện · 12 xác thực · 12 kiểm tra",
  ],
  "Weight seed": ["Gewichtungs-Seed", "Seed trọng số"],
  Epochs: ["Epochen", "Epoch"],
  "Compare validation scores first. Reserve the test set for a final check.": [
    "Vergleiche zuerst die Validierungswerte. Verwende den Testsatz erst für die abschließende Prüfung.",
    "Trước tiên hãy so sánh điểm xác thực. Dành tập kiểm tra cho bước đánh giá cuối.",
  ],
  "Ranked {part} pairs · A high reconstruction score does not establish a link. The preview contains only training edges and eight latent coordinates per node.":
    [
      "Gerankte {part}-Paare · Ein hoher Rekonstruktionswert belegt keine Kante. Die Vorschau enthält nur Trainingskanten und acht latente Koordinaten pro Knoten.",
      "Các cặp {part} được xếp hạng · Điểm tái tạo cao không chứng minh có liên kết. Bản xem trước chỉ có cạnh huấn luyện và tám tọa độ ẩn mỗi nút.",
    ],
  Pair: ["Paar", "Cặp"],
  Reconstruction: ["Rekonstruktion", "Tái tạo"],
  Edge: ["Kante", "Cạnh"],
  Nonedge: ["Keine Kante", "Không có cạnh"],
  "Ranked pairs": ["Gerankte Paare", "Cặp được xếp hạng"],
  "Graph predictions": ["Graphprognosen", "Dự đoán đồ thị"],
  "Preview graph": ["Graphvorschau", "Đồ thị xem trước"],
  "ROC AUC": ["ROC-AUC", "ROC AUC"],
  "The lowest validation loss selects the checkpoint. JSON includes its numeric weights and both holdouts. The graph includes both sets of predictions and original labels.":
    [
      "Der niedrigste Validierungsverlust bestimmt den Checkpoint. Das JSON enthält seine numerischen Gewichte und beide Testsätze. Der Graph enthält beide Vorhersagesätze und ursprüngliche Labels.",
      "Loss xác thực thấp nhất chọn checkpoint. JSON gồm trọng số dạng số và cả hai tập giữ lại. Đồ thị gồm dự đoán của cả hai tập và nhãn gốc.",
    ],
  "{title} by cluster on principal components 1 and 2": [
    "{title} nach Cluster auf Hauptkomponenten 1 und 2",
    "{title} theo cụm trên thành phần chính 1 và 2",
  ],
  "Classifier evaluation": ["Klassifikatorbewertung", "Đánh giá bộ phân loại"],
  "{part} model comparison": [
    "Modellvergleich ({part})",
    "So sánh mô hình {part}",
  ],
  "{part} confusion matrix": [
    "Konfusionsmatrix ({part})",
    "Ma trận nhầm lẫn {part}",
  ],
  "{model} confusion matrix · {part} · rows are actual classes, columns are predictions":
    [
      "{model}-Konfusionsmatrix · {part} · Zeilen zeigen tatsächliche Klassen, Spalten die Vorhersagen",
      "Ma trận nhầm lẫn {model} · {part} · hàng là lớp thực tế, cột là dự đoán",
    ],
  "Use validation to compare. Reserve test scores for the final model. Results describe one split and initialization.":
    [
      "Verwende die Validierung zum Vergleich. Nutze Testwerte erst für das endgültige Modell. Die Ergebnisse beziehen sich auf eine Aufteilung und Initialisierung.",
      "Dùng tập xác thực để so sánh. Dành điểm kiểm tra cho mô hình cuối. Kết quả mô tả một lần chia và khởi tạo.",
    ],
  "Confidence is the largest softmax score. It may be poorly calibrated.": [
    "Die Sicherheit ist der höchste Softmax-Wert und kann schlecht kalibriert sein.",
    "Độ tin cậy là điểm softmax cao nhất và có thể chưa được hiệu chuẩn tốt.",
  ],
  miss: ["Fehlklassifikation", "sai"],
  "Use prediction graph": ["Vorhersagegraph verwenden", "Dùng đồ thị dự đoán"],
  "hidden channels": ["verdeckte Kanäle", "kênh ẩn"],
  Rate: ["Rate", "Tốc độ học"],
  "Use {method} graph": ["{method}-Graph verwenden", "Dùng đồ thị {method}"],
  "The report includes both evaluation splits and numeric weights. Scores apply to these synthetic examples and this seed only.":
    [
      "Der Bericht enthält beide Evaluierungsaufteilungen und numerische Gewichte. Die Werte gelten nur für diese synthetischen Beispiele und diesen Seed.",
      "Báo cáo gồm cả hai tập đánh giá và trọng số dạng số. Điểm số chỉ áp dụng cho ví dụ tổng hợp và seed này.",
    ],
  "Raw p": ["Rohes p", "p thô"],
  "Adjusted p": ["Adjustiertes p", "p đã điều chỉnh"],
  "Back to sources": ["Zurück zu den Quellen", "Quay lại nguồn"],
  "Arrows point from food to consumer. The figures describe fictional species in abstract units.":
    [
      "Pfeile zeigen von der Nahrung zum Verbraucher. Die Abbildungen beschreiben fiktive Arten in abstrakten Einheiten.",
      "Mũi tên chỉ từ thức ăn đến loài tiêu thụ. Hình mô tả các loài hư cấu theo đơn vị trừu tượng.",
    ],
  "Descriptive summaries of raw petal length values for all 150 flowers. This activity opens with the test-score view so the descriptive labels are not shown during validation comparisons. These values describe this dataset and do not establish a biological rule or identify an unknown flower.":
    [
      "Beschreibende Zusammenfassungen der rohen Blütenblattlängen aller 150 Blüten. Diese Aktivität öffnet die Testansicht, damit die beschreibenden Labels beim Vergleich der Validierung nicht angezeigt werden. Die Werte beschreiben diesen Datensatz und begründen keine biologische Regel oder Identifikation einer unbekannten Blüte.",
      "Tóm tắt mô tả chiều dài cánh hoa thô của cả 150 hoa. Hoạt động mở ở chế độ điểm kiểm tra để nhãn mô tả không xuất hiện khi so sánh xác thực. Các giá trị chỉ mô tả tập dữ liệu này, không thiết lập quy luật sinh học hay xác định một hoa chưa biết.",
    ],
  "Neighbor voting uses training neighbors only, falling back to the majority class. Nearest centroid uses standardized features alone. Macro F1 gives every class equal weight.":
    [
      "Die Nachbarabstimmung verwendet nur Trainingsnachbarn und greift sonst auf die Mehrheitsklasse zurück. Der nächste Schwerpunkt verwendet nur standardisierte Merkmale. Makro-F1 gewichtet alle Klassen gleich.",
      "Bỏ phiếu láng giềng chỉ dùng láng giềng huấn luyện, nếu không có thì dùng lớp đa số. Tâm gần nhất chỉ dùng đặc trưng chuẩn hóa. Macro F1 cân bằng trọng số các lớp.",
    ],
  Model: ["Modell", "Mô hình"],
  GCN: ["GCN", "GCN"],
  GraphSAGE: ["GraphSAGE", "GraphSAGE"],
  "Hidden channels": ["Verdeckte Kanäle", "Kênh ẩn"],
  CUDA: ["CUDA", "CUDA"],
  observations: ["Beobachtungen", "quan sát"],
  communities: ["Gemeinschaften", "cộng đồng"],
  "Excluded {count} observations without physical evidence.": [
    "{count} Beobachtungen ohne physische Evidenz ausgeschlossen.",
    "Đã loại {count} quan sát không có bằng chứng vật lý.",
  ],
  "Use filtered graph": ["Gefilterten Graphen verwenden", "Dùng đồ thị đã lọc"],
  "Graph JSON": ["Graph-JSON", "JSON đồ thị"],
  "Analysis JSON": ["Analyse-JSON", "JSON phân tích"],
  "Membership CSV": ["Mitgliedschafts-CSV", "CSV thành viên"],
  "Hubs rank by distinct neighbors in this view. Loops and repeated observations do not increase that count. Louvain groups are structural hypotheses (seed {seed}, resolution {resolution}).":
    [
      "Hubs werden in dieser Ansicht nach unterschiedlichen Nachbarn geordnet. Schleifen und wiederholte Beobachtungen erhöhen die Zahl nicht. Louvain-Gruppen sind Strukturhypothesen (Seed {seed}, Auflösung {resolution}).",
      "Hub được xếp hạng theo láng giềng khác nhau trong chế độ xem này. Vòng lặp và quan sát lặp không làm tăng số đếm. Nhóm Louvain là giả thuyết cấu trúc (seed {seed}, độ phân giải {resolution}).",
    ],
  "Hub ranking": ["Hub-Rangfolge", "Xếp hạng hub"],
  Record: ["Datensatz", "Hồ sơ"],
  Neighbors: ["Nachbarn", "Láng giềng"],
  Hops: ["Schritte", "Bước"],
  Annotation: ["Annotation", "Chú giải"],
  "Teaching example of enrichment": [
    "Lehrbeispiel zur Anreicherung",
    "Ví dụ giảng dạy về làm giàu",
  ],
  "North and South are fictional labels. Each covers four of the original eight records. One-sided hypergeometric tails use that fixed background. Bonferroni adjusts for all {count} comparisons in this view. The exercise cannot establish biological function.":
    [
      "Nord und Süd sind fiktive Labels. Jedes umfasst vier der ursprünglich acht Datensätze. Einseitige hypergeometrische Verteilungen verwenden diesen festen Hintergrund. Bonferroni korrigiert alle {count} Vergleiche dieser Ansicht. Die Übung belegt keine biologische Funktion.",
      "Bắc và Nam là nhãn hư cấu. Mỗi nhãn bao phủ bốn trong tám hồ sơ gốc. Đuôi siêu bội một phía dùng nền cố định đó. Bonferroni điều chỉnh cả {count} phép so sánh trong chế độ xem. Bài tập không chứng minh chức năng sinh học.",
    ],
  "Category enrichment": ["Kategorienanreicherung", "Làm giàu danh mục"],
  Category: ["Kategorie", "Danh mục"],
  Overlap: ["Überschneidung", "Giao nhau"],
  "Enrichment unavailable. This input lacks a verified annotation background.":
    [
      "Anreicherung nicht verfügbar. Für diese Eingabe fehlt ein überprüfter Annotationshintergrund.",
      "Không có kết quả làm giàu. Đầu vào này thiếu tập nền chú giải đã xác minh.",
    ],
  "Could not analyze the records.": [
    "Datensätze konnten nicht analysiert werden.",
    "Không thể phân tích hồ sơ.",
  ],
  "Interaction analysis": ["Interaktionsanalyse", "Phân tích tương tác"],
  "STRING associations": ["STRING-Zusammenhänge", "Liên hệ STRING"],
  "BioGRID physical observations": [
    "Physische BioGRID-Beobachtungen",
    "Quan sát vật lý BioGRID",
  ],
  "Fictional records": ["Fiktive Datensätze", "Hồ sơ hư cấu"],
  "Combined confidence applies to the whole association. It does not establish direct binding.":
    [
      "Die kombinierte Sicherheit gilt für den gesamten Zusammenhang und belegt keine direkte Bindung.",
      "Độ tin cậy tổng hợp áp dụng cho toàn bộ mối liên hệ, không chứng minh gắn kết trực tiếp.",
    ],
  "Only physical observations are included. Gene records can represent multiple products.":
    [
      "Es sind nur physische Beobachtungen enthalten. Gen-Datensätze können mehrere Produkte darstellen.",
      "Chỉ gồm quan sát vật lý. Hồ sơ gen có thể đại diện cho nhiều sản phẩm.",
    ],
  "Associations do not establish causation or clinical relevance.": [
    "Zusammenhänge belegen weder Kausalität noch klinische Relevanz.",
    "Mối liên hệ không chứng minh nhân quả hoặc ý nghĩa lâm sàng.",
  ],
  "Minimum confidence": ["Mindest-Sicherheit", "Độ tin cậy tối thiểu"],
  "All evidence": ["Alle Evidenz", "Tất cả bằng chứng"],
  "Find a record": ["Datensatz suchen", "Tìm hồ sơ"],
  "Label, ID or annotation": [
    "Bezeichnung, ID oder Annotation",
    "Nhãn, ID hoặc chú giải",
  ],
  "Neighborhood center": ["Zentrum der Nachbarschaft", "Tâm lân cận"],
  "Whole graph": ["Gesamter Graph", "Toàn bộ đồ thị"],
  Radius: ["Radius", "Bán kính"],
  "1 hop": ["1 Schritt", "1 bước"],
  "2 hops": ["2 Schritte", "2 bước"],
  "Analyzing…": ["Wird analysiert …", "Đang phân tích…"],
  "Analyze interactions": ["Interaktionen analysieren", "Phân tích tương tác"],
  "Choose a matching record as the neighborhood center, or clear the search.": [
    "Wähle einen passenden Datensatz als Zentrum der Nachbarschaft oder lösche die Suche.",
    "Chọn hồ sơ phù hợp làm tâm lân cận hoặc xóa tìm kiếm.",
  ],
  "No matching records. Try another label or ID.": [
    "Keine passenden Datensätze. Versuche eine andere Bezeichnung oder ID.",
    "Không có hồ sơ phù hợp. Hãy thử nhãn hoặc ID khác.",
  ],
  CPU: ["CPU", "CPU"],
  "{nodes} nodes · {edges} edges · {train} train · {validation} validation · {test} test":
    [
      "{nodes} Knoten · {edges} Kanten · {train} Training · {validation} Validierung · {test} Test",
      "{nodes} đỉnh · {edges} cạnh · {train} huấn luyện · {validation} xác thực · {test} kiểm tra",
    ],
  "Use validation for comparison. Reserve the test set for a final check. These scores describe one split.":
    [
      "Verwende die Validierung zum Vergleich. Nutze den Testsatz erst für die abschließende Prüfung. Die Werte beziehen sich auf eine Aufteilung.",
      "Dùng tập xác thực để so sánh. Dành tập kiểm tra cho bước đánh giá cuối. Các điểm số mô tả một lần chia.",
    ],
  "Only training nodes are embedded.": [
    "Nur Trainingsknoten werden eingebettet.",
    "Chỉ nút huấn luyện được embedding.",
  ],
  "All nodes are embedded.": [
    "Alle Knoten werden eingebettet.",
    "Tất cả nút được embedding.",
  ],
  "Neither method assigns coordinates to new nodes. Walks start eight times per node. Lower p favors returns and lower q favors exploration. The seed controls splitting, walks and clustering.":
    [
      "Keine der Methoden weist neuen Knoten Koordinaten zu. Pro Knoten starten acht Läufe. Ein niedrigeres p begünstigt Rückläufe, ein niedrigeres q die Erkundung. Der Seed steuert Aufteilung, Läufe und Clustering.",
      "Không phương pháp nào gán tọa độ cho nút mới. Mỗi nút bắt đầu tám lần đi bộ. p thấp ưu tiên quay lại, q thấp ưu tiên khám phá. Seed điều khiển chia tập, bước đi và phân cụm.",
    ],
  "Predict the {target} on a graph built from five nearest neighbors. Edges encode feature similarity.":
    [
      "Prognostiziere {target} in einem Graphen aus fünf nächsten Nachbarn. Kanten kodieren die Merkmalsähnlichkeit.",
      "Dự đoán {target} trên đồ thị tạo từ năm láng giềng gần nhất. Cạnh mã hóa độ tương đồng đặc trưng.",
    ],
  species: ["Art", "loài"],
  cultivar: ["Sorte", "giống cây"],
  "Predict synthetic group labels. Links are more likely {relationship}": [
    "Prognostiziere synthetische Gruppenlabels. Kanten sind wahrscheinlicher {relationship}",
    "Dự đoán nhãn nhóm tổng hợp. Liên kết có khả năng nằm {relationship}",
  ],
  "within groups.": ["innerhalb von Gruppen.", "trong nhóm."],
  "between groups.": ["zwischen Gruppen.", "giữa các nhóm."],
  "Unseen nodes join training neighbors only at prediction time.": [
    "Unbekannte Knoten werden erst bei der Prognose mit Trainingsnachbarn verbunden.",
    "Nút chưa thấy chỉ nối với láng giềng huấn luyện khi dự đoán.",
  ],
  "All nodes and links are visible during training. Held-out labels stay hidden from the models.":
    [
      "Während des Trainings sind alle Knoten und Kanten sichtbar. Zurückgehaltene Labels bleiben den Modellen verborgen.",
      "Khi huấn luyện, mọi nút và liên kết đều hiển thị. Nhãn giữ lại vẫn bị ẩn khỏi mô hình.",
    ],
  Baseline: ["Basisverfahren", "Mô hình cơ sở"],
  Flowers: ["Blüten", "Hoa"],
  "Mean (cm)": ["Mittelwert (cm)", "Trung bình (cm)"],
  "Minimum (cm)": ["Minimum (cm)", "Tối thiểu (cm)"],
  "Maximum (cm)": ["Maximum (cm)", "Tối đa (cm)"],
  "Describe Iris petal lengths": [
    "Iris-Blütenblattlängen beschreiben",
    "Mô tả chiều dài cánh hoa Iris",
  ],
  "Iris petal length summaries in centimeters": [
    "Zusammenfassung der Iris-Blütenblattlängen in Zentimetern",
    "Tóm tắt chiều dài cánh hoa Iris theo centimet",
  ],
  "Close graph learning": ["Graphlernen schließen", "Đóng học đồ thị"],
  "Baselines run locally with NumPy.": [
    "Basisverfahren laufen lokal mit NumPy.",
    "Mô hình cơ sở chạy cục bộ bằng NumPy.",
  ],
  "Optional package status unavailable.": [
    "Status optionaler Pakete nicht verfügbar.",
    "Không có trạng thái gói tùy chọn.",
  ],
  "Optional ML packages are absent. All three baselines remain available.": [
    "Optionale ML-Pakete fehlen. Alle drei Basisverfahren bleiben verfügbar.",
    "Thiếu gói ML tùy chọn. Cả ba mô hình cơ sở vẫn dùng được.",
  ],
  "Prediction task": ["Vorhersageaufgabe", "Nhiệm vụ dự đoán"],
  Network: ["Netzwerk", "Mạng"],
  "Learning rate": ["Lernrate", "Tốc độ học"],
  Device: ["Gerät", "Thiết bị"],
  "Reconstruct missing edges with a GCN autoencoder. Only training edges carry messages. CPU · rate 0.01.":
    [
      "Fehlende Kanten mit einem GCN-Autoencoder rekonstruieren. Nur Trainingskanten übertragen Nachrichten. CPU · Rate 0,01.",
      "Tái tạo cạnh bị thiếu bằng autoencoder GCN. Chỉ cạnh huấn luyện truyền thông tin. CPU · tốc độ 0,01.",
    ],
  "Classify 60 distinct graphs with two GCN layers and mean pooling. The split holds out whole graphs. CPU · rate 0.01.":
    [
      "60 verschiedene Graphen mit zwei GCN-Schichten und Mittelwert-Pooling klassifizieren. Die Aufteilung hält ganze Graphen zurück. CPU · Rate 0,01.",
      "Phân loại 60 đồ thị riêng biệt bằng hai lớp GCN và gộp trung bình. Tập chia giữ lại toàn bộ đồ thị. CPU · tốc độ 0,01.",
    ],
  "Unseen nodes only receive messages from training neighbors at evaluation.": [
    "Unbekannte Knoten erhalten bei der Auswertung nur Nachrichten von Trainingsnachbarn.",
    "Nút chưa thấy chỉ nhận thông tin từ láng giềng huấn luyện khi đánh giá.",
  ],
  "All nodes exchange messages. Only training labels guide the optimizer.": [
    "Alle Knoten tauschen Nachrichten aus. Nur Trainingslabels steuern den Optimierer.",
    "Tất cả nút trao đổi thông tin. Chỉ nhãn huấn luyện hướng dẫn bộ tối ưu.",
  ],
  "The API keeps the latest completed run. Download it before replacing it.": [
    "Die API speichert den letzten abgeschlossenen Lauf. Lade ihn herunter, bevor du ihn ersetzt.",
    "API giữ lần chạy hoàn tất mới nhất. Hãy tải xuống trước khi thay thế.",
  ],
  "Neural networks need PyTorch and PyG. Restart the API from the repository with":
    [
      "Neuronale Netze benötigen PyTorch und PyG. Starte die API aus dem Repository neu mit",
      "Mạng nơ-ron cần PyTorch và PyG. Khởi động lại API từ kho mã bằng",
    ],
  ". Baselines and embeddings work without them.": [
    ". Basisverfahren und Einbettungen funktionieren ohne sie.",
    ". Mô hình cơ sở và embedding vẫn hoạt động mà không cần chúng.",
  ],
  "Refresh status": ["Status aktualisieren", "Làm mới trạng thái"],
  "Epoch {current} of {total} · validation loss {loss}": [
    "Epoche {current} von {total} · Validierungsverlust {loss}",
    "Epoch {current} trên {total} · loss xác thực {loss}",
  ],
  "Starting {model}…": ["{model} startet …", "Đang bắt đầu {model}…"],
  "Training epochs": ["Trainingsepochen", "Epoch huấn luyện"],
  "Cancel training": ["Training abbrechen", "Hủy huấn luyện"],
  "Could not change training status.": [
    "Trainingsstatus konnte nicht geändert werden.",
    "Không thể đổi trạng thái huấn luyện.",
  ],
  Training: ["Training", "Huấn luyện"],
  "The numerical invariant drifted by at most {drift}. This checks integration accuracy. The ideal model oscillates without damping away from equilibrium. The observation window cannot establish ecosystem stability.":
    [
      "Die numerische Invariante wich höchstens um {drift} ab. Dies prüft die Integrationsgenauigkeit. Das ideale Modell schwingt ohne Dämpfung um das Gleichgewicht. Das Beobachtungsfenster kann keine Stabilität des Ökosystems belegen.",
      "Bất biến số lệch tối đa {drift}. Điều này kiểm tra độ chính xác tích phân. Mô hình lý tưởng dao động không suy giảm quanh trạng thái cân bằng. Khoảng quan sát không thể chứng minh tính ổn định hệ sinh thái.",
    ],
  "dx/dt = x(1 − y) and dy/dt = y(x − 1), with prey x and predator y. The invariant is x − ln x + y − ln y. {method}.":
    [
      "dx/dt = x(1 − y) und dy/dt = y(x − 1), mit Beute x und Räuber y. Die Invariante lautet x − ln x + y − ln y. {method}.",
      "dx/dt = x(1 − y) và dy/dt = y(x − 1), với con mồi x và kẻ săn mồi y. Bất biến là x − ln x + y − ln y. {method}.",
    ],
  "{count} held-out edges and the same number of sampled nonedges. AUC measures ranking, with half credit for ties.":
    [
      "{count} zurückgehaltene Kanten und ebenso viele gezogene Nichtkanten. AUC misst die Rangfolge; Gleichstände erhalten halbe Punkte.",
      "{count} cạnh giữ lại và cùng số lượng cặp không cạnh được lấy mẫu. AUC đo xếp hạng, đồng hạng nhận nửa điểm.",
    ],
  "Each graph has 16 nodes and 24 edges. A maximum degree above three identifies the hub class by construction.":
    [
      "Jeder Graph hat 16 Knoten und 24 Kanten. Ein maximaler Grad über drei kennzeichnet konstruktionsbedingt die Hubklasse.",
      "Mỗi đồ thị có 16 nút và 24 cạnh. Bậc tối đa trên ba xác định lớp hub theo cách tạo dữ liệu.",
    ],
  "Inspect a {part} graph. Confidence is the highest softmax score and may be poorly calibrated.":
    [
      "Untersuche einen {part}-Graphen. Die Sicherheit ist der höchste Softmax-Wert und kann schlecht kalibriert sein.",
      "Kiểm tra đồ thị {part}. Độ tin cậy là điểm softmax cao nhất và có thể chưa được hiệu chuẩn tốt.",
    ],
  "Query {provider}": ["{provider} abfragen", "Tra cứu {provider}"],
  "{topology}. During fitting, {nodes} nodes and {edges} edges are visible. Only {train} training labels are used.":
    [
      "{topology}. Beim Anpassen sind {nodes} Knoten und {edges} Kanten sichtbar. Nur {train} Trainingslabels werden verwendet.",
      "{topology}. Khi khớp mô hình, thấy {nodes} đỉnh và {edges} cạnh. Chỉ dùng {train} nhãn huấn luyện.",
    ],
  "Held-out predictions": [
    "Zurückgehaltene Vorhersagen",
    "Dự đoán tập giữ lại",
  ],
  "Training statistics and source": [
    "Trainingsstatistik und Quelle",
    "Thống kê huấn luyện và nguồn",
  ],
  "Each feature is centered and scaled using the training rows. Equal measurement vectors stay in the same split. The target, node ID and split are excluded from the features.":
    [
      "Jedes Merkmal wird anhand der Trainingszeilen zentriert und skaliert. Gleiche Messvektoren bleiben in derselben Aufteilung. Ziel, Knoten-ID und Aufteilung sind keine Merkmale.",
      "Mỗi đặc trưng được căn giữa và chuẩn hóa bằng các hàng huấn luyện. Vector đo giống nhau nằm cùng tập. Mục tiêu, ID nút và tập chia không được dùng làm đặc trưng.",
    ],
  "The graph includes the original labels and split assignments. The JSON report also includes both evaluation sets and their predictions.":
    [
      "Der Graph enthält die ursprünglichen Labels und Aufteilungen. Der JSON-Bericht enthält außerdem beide Auswertungssätze und ihre Vorhersagen.",
      "Đồ thị gồm nhãn gốc và phân chia tập. Báo cáo JSON cũng gồm cả hai tập đánh giá và dự đoán của chúng.",
    ],
  "Download baseline report": [
    "Basisbericht herunterladen",
    "Tải báo cáo mô hình cơ sở",
  ],
  "Use dataset graph": ["Datensatzgraph verwenden", "Dùng đồ thị tập dữ liệu"],
  records: ["Datensätze", "hồ sơ"],
  "Feature scaling": ["Merkmalskalierung", "Chuẩn hóa đặc trưng"],
} satisfies Catalog;

export default scienceMessages;
