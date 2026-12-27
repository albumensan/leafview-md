import SwiftUI
import WebKit

/// 手前のウィンドウの拡大・縮小。⌘+ と ⌘- は、Safari と同じように文字を折り返し直す。
enum Zoom {
    private static var webView: WKWebView? {
        NSApp.mainWindow?.contentView?.firstWebView
    }

    static func zoomIn() {
        call("zoomIn()")
    }

    static func zoomOut() {
        call("zoomOut()")
    }

    /// ピンチでの拡大も含めて 100% に戻す。
    static func reset() {
        guard let webView else { return }
        // 画面の中央に見えている場所を保つ。中央の点をそのまま渡すと、2 倍のとき以外は
        // 表示がずれるので、Mac での実測に合わせて補正する。
        let factor = webView.magnification - 1
        let bounds = webView.bounds
        webView.setMagnification(1, centeredAt: CGPoint(x: bounds.midX * factor, y: bounds.midY * factor))
        call("resetZoom()")
    }

    /// 倍率は viewer.js が持つ。読んでいる場所を保つには、折り返しのあとの位置を知る必要があるため。
    private static func call(_ function: String) {
        webView?.callAsyncJavaScript(function, arguments: [:], in: nil, in: .page)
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
        Button("実際のサイズ") { Zoom.reset() }
            .keyboardShortcut("0")
        Button("拡大") { Zoom.zoomIn() }
            .keyboardShortcut("+")
        Button("縮小") { Zoom.zoomOut() }
            .keyboardShortcut("-")
    }
}

private extension NSView {
    var firstWebView: WKWebView? {
        self as? WKWebView ?? subviews.lazy.compactMap(\.firstWebView).first
    }
}
