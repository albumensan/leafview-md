import SwiftUI
import WebKit

/// 手前のウィンドウの拡大・縮小。⌘+ と ⌘- は、Safari と同じように文字を折り返し直す。
enum Zoom {
    private static let levels: [CGFloat] = [0.5, 0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3]

    private static var webView: WKWebView? {
        NSApp.mainWindow?.contentView?.firstWebView
    }

    static func zoomIn() {
        guard let webView, let level = levels.first(where: { $0 > webView.pageZoom + 0.01 }) else { return }
        webView.pageZoom = level
    }

    static func zoomOut() {
        guard let webView, let level = levels.last(where: { $0 < webView.pageZoom - 0.01 }) else { return }
        webView.pageZoom = level
    }

    /// ピンチでの拡大も含めて 100% に戻す。
    static func reset() {
        guard let webView else { return }
        // 画面の中央に見えている場所を保つ。中央の点をそのまま渡すと、2 倍のとき以外は
        // 表示がずれるので、Mac での実測に合わせて補正する。
        let factor = webView.magnification - 1
        let bounds = webView.bounds
        webView.setMagnification(1, centeredAt: CGPoint(x: bounds.midX * factor, y: bounds.midY * factor))
        webView.pageZoom = 1
    }

    /// 「+」のキーを、Shift を押しても押さなくても ⌘+ として扱う（US 配列は ⌘=、日本語配列は ⌘;）。
    static func handleZoomInKey() {
        NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
            let modifiers = event.modifierFlags.intersection([.command, .shift, .option, .control])
            guard modifiers.subtracting(.shift) == .command,
                  event.characters(byApplyingModifiers: .shift) == "+" else { return event }
            zoomIn()
            return nil
        }
    }
}

struct ZoomButtons: View {
    var body: some View {
        Button("実際のサイズ", action: Zoom.reset)
            .keyboardShortcut("0")
        Button("拡大", action: Zoom.zoomIn)
            .keyboardShortcut("+")
        Button("縮小", action: Zoom.zoomOut)
            .keyboardShortcut("-")
    }
}

private extension NSView {
    var firstWebView: WKWebView? {
        self as? WKWebView ?? subviews.lazy.compactMap(\.firstWebView).first
    }
}
