import type { Catalog } from "../locale";

export const mergeMessages: Catalog = {
  "Merge projects": ["Projekte zusammenführen", "Gộp dự án"],
  "Merge a saved graph revision into a separate draft. The current canvas is the base graph.":
    [
      "Führe eine gespeicherte Graph-Revision in einem separaten Entwurf zusammen. Der aktuelle Graph ist die Basis.",
      "Gộp một phiên bản đồ thị đã lưu vào bản nháp riêng. Đồ thị hiện tại là nền gộp.",
    ],
  "The current graph has unsaved edits. They will be used as the base for this separate draft.":
    [
      "Der aktuelle Graph enthält ungespeicherte Änderungen. Sie werden als Basis für den separaten Entwurf verwendet.",
      "Đồ thị hiện tại có thay đổi chưa lưu. Các thay đổi sẽ làm nền cho bản nháp riêng.",
    ],
  "Saved project": ["Gespeichertes Projekt", "Dự án đã lưu"],
  "Saved revision": ["Gespeicherte Revision", "Phiên bản đã lưu"],
  "Choose another project or revision.": [
    "Wähle ein anderes Projekt oder eine andere Revision.",
    "Chọn dự án hoặc phiên bản khác.",
  ],
  "Loading saved revision…": [
    "Gespeicherte Revision wird geladen…",
    "Đang tải phiên bản đã lưu…",
  ],
  "Preview merge": ["Zusammenführung prüfen", "Xem trước bản gộp"],
  "Rename colliding incoming IDs and metadata keys to keep both.": [
    "Benenne kollidierende eingehende IDs und Metadatenschlüssel um, um beide zu behalten.",
    "Đổi tên ID và khóa siêu dữ liệu bị trùng từ bản nhập để giữ cả hai.",
  ],
  "Skip conflicting parallel edges when the graph is simple.": [
    "Überspringe widersprüchliche parallele Kanten in einem einfachen Graphen.",
    "Bỏ qua cạnh song song bị xung đột khi đồ thị là đơn.",
  ],
  "Graph settings must match exactly.": [
    "Die Graph-Einstellungen müssen genau übereinstimmen.",
    "Cài đặt đồ thị phải khớp hoàn toàn.",
  ],
  "Incoming node position conflicts with the base graph.": [
    "Die Position des eingehenden Knotens widerspricht dem Basisgraphen.",
    "Vị trí đỉnh nhập vào xung đột với đồ thị nền.",
  ],
  "Incoming node ID conflicts with different node data.": [
    "Die eingehende Knoten-ID hat andere Knotendaten.",
    "ID đỉnh nhập vào có dữ liệu đỉnh khác.",
  ],
  "Graph metadata conflicts with the base graph.": [
    "Graph-Metadaten widersprechen dem Basisgraphen.",
    "Siêu dữ liệu đồ thị xung đột với đồ thị nền.",
  ],
  "Incoming edge depends on a node collision that must be resolved.": [
    "Die eingehende Kante hängt von einer ungelösten Knotenkollision ab.",
    "Cạnh nhập vào phụ thuộc vào xung đột đỉnh chưa được giải quyết.",
  ],
  "Incoming edge ID conflicts with different edge data.": [
    "Die eingehende Kanten-ID hat andere Kantendaten.",
    "ID cạnh nhập vào có dữ liệu cạnh khác.",
  ],
  "Incoming edge would create a simple-graph parallel edge.": [
    "Die eingehende Kante würde eine parallele Kante im einfachen Graphen erzeugen.",
    "Cạnh nhập vào sẽ tạo cạnh song song trong đồ thị đơn.",
  ],
  "Merged graph would exceed the node limit.": [
    "Der zusammengeführte Graph würde das Knotenlimit überschreiten.",
    "Đồ thị gộp sẽ vượt giới hạn đỉnh.",
  ],
  "Merged graph would exceed the edge limit.": [
    "Der zusammengeführte Graph würde das Kantenlimit überschreiten.",
    "Đồ thị gộp sẽ vượt giới hạn cạnh.",
  ],
  "Merged graph would exceed the attribute limit.": [
    "Der zusammengeführte Graph würde das Attributlimit überschreiten.",
    "Đồ thị gộp sẽ vượt giới hạn thuộc tính.",
  ],
  "Merge conflicts": ["Konflikte beim Zusammenführen", "Xung đột khi gộp"],
  "Incoming node {id}": ["Eingehender Knoten {id}", "Đỉnh nhập vào {id}"],
  "Incoming edge {id}": ["Eingehende Kante {id}", "Cạnh nhập vào {id}"],
  "Merge preview": ["Zusammenführungsvorschau", "Bản xem trước gộp"],
  "Incoming nodes added": ["Hinzugefügte Knoten", "Đỉnh được thêm"],
  "Exact nodes kept once": [
    "Exakte Knoten einmal behalten",
    "Đỉnh trùng khớp được giữ một lần",
  ],
  "Renamed incoming nodes": [
    "Umbenannte eingehende Knoten",
    "Đỉnh nhập vào được đổi tên",
  ],
  "Incoming edges added": ["Hinzugefügte Kanten", "Cạnh được thêm"],
  "Incoming node actions": [
    "Aktionen für eingehende Knoten",
    "Thao tác với đỉnh nhập vào",
  ],
  "Incoming edge actions": [
    "Aktionen für eingehende Kanten",
    "Thao tác với cạnh nhập vào",
  ],
  "Exact edges kept once": [
    "Exakte Kanten einmal behalten",
    "Cạnh trùng khớp được giữ một lần",
  ],
  "Renamed incoming edges": [
    "Umbenannte eingehende Kanten",
    "Cạnh nhập vào được đổi tên",
  ],
  "Incoming edges skipped": [
    "Übersprungene eingehende Kanten",
    "Cạnh nhập vào bị bỏ qua",
  ],
  "Changed graph attributes renamed": [
    "Umbenannte Graphattribute",
    "Thuộc tính đồ thị được đổi tên",
  ],
  "Positions filled from incoming graph": [
    "Übernommene Positionen",
    "Vị trí được bổ sung từ đồ thị nhập vào",
  ],
  "Create separate draft": [
    "Separaten Entwurf erstellen",
    "Tạo bản nháp riêng",
  ],
  "Download transformation log": [
    "Änderungsprotokoll herunterladen",
    "Tải nhật ký biến đổi",
  ],
  "The preview has unresolved conflicts. Choose a safe option or resolve them before merging.":
    [
      "Die Vorschau enthält ungelöste Konflikte. Wähle eine sichere Option oder löse sie vor dem Zusammenführen.",
      "Bản xem trước còn xung đột chưa giải quyết. Chọn tùy chọn an toàn hoặc xử lý xung đột trước khi gộp.",
    ],
  "Exact matches are kept once. Renames and deliberate skips are listed in the preview and downloaded log.":
    [
      "Exakte Übereinstimmungen bleiben einmal erhalten. Umbenennungen und bewusst übersprungene Objekte stehen in der Vorschau und im heruntergeladenen Protokoll.",
      "Đối tượng trùng khớp chỉ giữ một lần. Tên mới và mục bị bỏ qua có chủ ý được liệt kê trong bản xem trước và nhật ký tải xuống.",
    ],
  "No other saved revisions are available.": [
    "Keine andere gespeicherte Revision verfügbar.",
    "Không có phiên bản đã lưu nào khác.",
  ],
  "Merge opened as a separate draft.": [
    "Die Zusammenführung wurde als separater Entwurf geöffnet.",
    "Bản gộp đã mở dưới dạng bản nháp riêng.",
  ],
  Matched: ["Übereinstimmend", "Trùng khớp"],
  Added: ["Hinzugefügt", "Đã thêm"],
  Renamed: ["Umbenannt", "Đã đổi tên"],
  Skipped: ["Übersprungen", "Đã bỏ qua"],
  Blocked: ["Blockiert", "Bị chặn"],
  "Showing {shown} of {total} items. Download the log for the full list.": [
    "{shown} von {total} Einträgen werden angezeigt. Lade das Protokoll für die vollständige Liste herunter.",
    "Đang hiển thị {shown}/{total} mục. Tải nhật ký để xem toàn bộ.",
  ],
  "Download merge log": [
    "Zusammenführungsprotokoll herunterladen",
    "Tải nhật ký gộp",
  ],
};
