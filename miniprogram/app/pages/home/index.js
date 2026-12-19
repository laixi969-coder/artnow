const { features, styles, geometry, choosePhoto } = require('../../library')
const drafts = require('../../drafts')
const { sizeOf, sizes } = require('../../layers')
const favoriteKey = 'artnow.favoriteStyles.v1'
const groups = [
  { title: '全部', ids: '' },
  { title: '摄影', ids: 'surreal fashion lifestyle cinema editorial' },
  { title: '印刷', ids: 'retro collage handmade tactile oriental' },
  { title: '图形', ids: 'brutal type geometry optical deco pop' },
  { title: '实验', ids: 'industrial digital atlas clay' }
]
const message = title => wx.showToast({ title, icon: 'none' })

Page({
  data: {
    examples:require("../../shared").examples, features, groups, category: 0, favorites: [], likedOnly: false, slide: 0,
    entries: [], visible: [], shelf: false, query: '', list: [], top: 0, nav: 44, inset: 0
  },
  onLoad() {
    this.onResize()
    try {
      const favorites = wx.getStorageSync(favoriteKey)
      if (Array.isArray(favorites)) this.setData({ favorites })
    } catch (_) { message('收藏读取失败') }
    this.filterStyles()
  },
  onResize() {
    const info = geometry()
    this.setData({ ...info, heroHeight: Math.round(Math.min(info.windowWidth * .74, info.windowHeight * .38, 410)) })
  },
  onShow() {
    this.opening = false
    this.refreshDrafts()
  },
  refreshDrafts() {
    try {
      const entries = drafts.list().map(({ id, name, date, doc, thumbnail, auto }) => ({
        id, name, date, titles:[doc.fields.title,doc.fields.zh].join(' '), auto: !!auto, style: doc.style, thumbnail: thumbnail || '',
        label: styles.find(item => item.id === doc.style).label, ratio: sizeOf(doc).ratio
      }))
      this.setData({ entries })
      this.search()
    } catch (_) { message('无法读取本机草稿') }
  },
  search(e) {
    const query = e ? e.detail.value : this.data.query
    const needle = query.trim().toLowerCase()
    const format = sizes.find(item => item.ratio === needle.replace('：', ':'))
    const list = this.data.entries.filter(entry => format ? entry.ratio === format.ratio :
      [entry.name, entry.titles, entry.date, entry.label, entry.ratio].join(' ').toLowerCase().includes(needle))
    this.setData({ query, list })
  },
  missingThumbnail(e) {
    const id = e.currentTarget.dataset.id
    if (!this.data.entries.some(d => d.id === id && d.thumbnail)) return
    this.setData({ entries: this.data.entries.map(d => d.id === id ? { ...d, thumbnail: '' } : d) })
    this.search()
  },
  openShelf() { this.setData({ shelf: true, list: this.data.entries, query: '' }) },
  closeShelf() { this.setData({ shelf: false }) },
  async deleteDraft(e) {
    const id = e.currentTarget.dataset.id
    const entry = this.data.entries.find(d => d.id === id)
    if (!entry) return
    const result = await wx.showModal({ title: '删除本机草稿？', content: '「' + entry.name + '」' + entry.ratio + ' 版本及其底图副本会一起删除，无法恢复。',
      confirmText: '删除', confirmColor: '#bd3131' })
    if (!result.confirm) return
    try { drafts.remove(id); this.refreshDrafts() } catch (_) { message('删除失败，请重试') }
  },
  filterStyles() {
    const { category, favorites, likedOnly } = this.data
    const ids = groups[category].ids.split(' ')
    this.setData({ visible: styles.filter(item =>
      likedOnly ? favorites.includes(item.id) : !category || ids.includes(item.id)
    ).map(item => ({ ...item, liked: favorites.includes(item.id) })) })
  },
  filter(e) {
    this.setData({ category: e.currentTarget.dataset.index, likedOnly: false })
    this.filterStyles()
  },
  showLiked() {
    this.setData({ likedOnly: !this.data.likedOnly, category: 0 })
    this.filterStyles()
  },
  like(e) {
    const id = e.currentTarget.dataset.id
    const old = this.data.favorites
    const favorites = old.includes(id) ? old.filter(item => item !== id) : [...old, id]
    try {
      wx.setStorageSync(favoriteKey, favorites)
      this.setData({ favorites })
      this.filterStyles()
    } catch (_) { message('收藏未保存，请检查本机空间') }
  },
  reference() { choosePhoto(path => { getApp().reference = path; this.navigate({compose:'reference'}) }) },
  reveal(e) { const id=e.currentTarget.dataset.id; this.setData({original:this.data.original===id?'':id}) },
  slide(e) { this.setData({ slide: e.detail.current }) },
  launch(e) { this.navigate(e.currentTarget.dataset) },
  photo() { choosePhoto(path => { getApp().nextPhoto = path; this.navigate({ compose: 'photo' }) }) },
  navigate(options) {
    if (this.opening) return
    this.opening = true
    const query = Object.keys(options).map(k => k + '=' + encodeURIComponent(options[k])).join('&')
    wx.navigateTo({ url: '/pages/editor/index?' + query, fail: () => {
      this.opening = false
      message('无法打开编辑器，请重试')
    } })
  }
})
