// Only injected into the shared browser modules in this build.
const canvasFactory = {
  createElement() {
    return wx.createOffscreenCanvas({ type: '2d', width: 112, height: 85 })
  }
}

// Keep Latin words intact on JS engines without ICU word segmentation.
class SimpleWords {
  segment(text) {
    return (text.match(/[a-zA-Z0-9]+|./gu) || []).map(segment => ({ segment }))
  }
}

const Words = typeof Intl !== 'undefined' && Intl.Segmenter || SimpleWords
export { canvasFactory as document, Words as 'Intl.Segmenter' }

// Only plain layer data crosses the WeChat page boundary.
const clone = value => JSON.parse(JSON.stringify(value))
export { clone as structuredClone }
