const { cards } = require('./shared')
const { initial } = require('./poster')
const names = {
  surreal: '超现实',
  retro: '复古印刷',
  editorial: '极简编辑',
  collage: '混合拼贴',
  type: '实验字体',
  handmade: '人文手作',
  brutal: '新粗野',
  tactile: '触感材质',
  oriental: '东方图录',
  industrial: '工业技术',
  digital: '复古数码',
  pop: '波普招贴',
  fashion: '时尚刊物',
  lifestyle: '自然生活',
  cinema: '电影叙事',
  geometry: '现代几何',
  atlas: '数据地图',
  optical: '欧普艺术',
  deco: '装饰艺术',
  clay: '黏土定格'
}
const styles = Object.keys(names).map(id => ({ id, name: cards[id].name, label: names[id] }))
const features = [
  { id: 'fold', title: '折页研究', english: 'Fold Study', style: 'surreal', brand: 'PAPER SCULPTURE', note: 'FORM & STRUCTURE' },
  { id: 'register', title: '套印研究', english: 'Overprint', style: 'fashion', brand: 'PRINT LAB', note: 'COLOUR IN LAYERS' },
  { id: 'folio', title: '装帧研究', english: 'Book Arts', style: 'editorial', brand: 'BOOK EXHIBITION', note: 'BINDING & PAPER' }
]
function template(id) {
  const f = features.find(item => item.id === id)
  if (!f) return initial()
  return { ...initial(), style: f.style, artwork: f.id,
    fields: { title: f.english.toUpperCase(), zh: f.title, brand: f.brand, note: f.note, date: 'VOL. 0' + (features.indexOf(f) + 1) } }
}
function geometry() {
  const { windowWidth, windowHeight, statusBarHeight, safeArea, screenHeight } = wx.getWindowInfo()
  const top = statusBarHeight || 0
  const menu = wx.getMenuButtonBoundingClientRect() || {}
  const nav = Math.max(44, menu.height + 2 * (menu.top - top) || 0)
  const menuInset = wx.artnow ? 0 : menu.left > 0 && menu.left < windowWidth ? windowWidth - menu.left + 8 : 104
  const inset = safeArea ? Math.max(0, screenHeight - safeArea.bottom) : 0
  return { top, nav, menuInset, inset, windowWidth, windowHeight }
}
function choosePhoto(selected) {
  wx.chooseMedia({
    count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['compressed'],
    success: res => { if (res.tempFiles.length) selected(res.tempFiles[0].tempFilePath) },
    fail: error => {
      if (/cancel/i.test(error.errMsg)) return
      if (/auth|denied|deny/i.test(error.errMsg)) {
        wx.showModal({ title: '无法读取照片', content: '请在设置中打开需要的相册或相机权限。',
          confirmText: '去设置', success: res => { if (res.confirm) wx.openSetting({}) } })
      } else wx.showToast({ icon: 'none', title: '选图失败，请重试' })
    }
  })
}
module.exports = { styles, features, template, geometry, choosePhoto }
