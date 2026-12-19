const key = 'artnow.posters.v1'
const ownedName = /^artnow-[0-9]+-[a-z0-9]+(-thumb)?\.jpg$/
function list() {
  const value = wx.getStorageSync(key)
  if (value === '' || value == null) return []
  if (!Array.isArray(value)) throw Error('本机草稿列表无法读取，请检查微信存储。')
  return value
}

function removeFile(path) {
  const prefix = wx.env.USER_DATA_PATH + '/'
  if (!path || !path.startsWith(prefix) || !ownedName.test(path.slice(prefix.length))) return
  try { wx.getFileSystemManager().unlinkSync(path) } catch (_) { /* Already unavailable. */ }
}

// Only replace the auto-save created by this editing session. Write new files
// and the index first so a quota error cannot damage a previous snapshot.
function save(doc, { auto = false, previous, thumbnail = '' } = {}) {
  const all = list()
  const old = previous && all.find(item => item.auto && item.id === previous.id)
  const now = new Date()
  const id = now.getTime() + '-' + Math.random().toString(36).slice(2, 9)
  const pad = n => String(n).padStart(2, '0')
  const date = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()) +
    '  ' + pad(now.getHours()) + ':' + pad(now.getMinutes())
  const base = wx.env.USER_DATA_PATH + '/artnow-' + id
  const fs = wx.getFileSystemManager()
  const reuse = old && previous.source === doc.photo
  const photo = doc.photo ? (reuse ? old.doc.photo : base + '.jpg') : ''
  const entry = { id, date, auto, name: doc.fields.title.replace(/\s+/g, ' ').trim() || doc.fields.zh.trim() || '我的海报',
    doc: { ...doc, photo } }
  try {
    if (photo && !reuse) fs.copyFileSync(doc.photo, photo)
    if (thumbnail) {
      try {
        fs.copyFileSync(thumbnail, base + '-thumb.jpg')
        entry.thumbnail = base + '-thumb.jpg'
      } catch (_) { /* A missing cover must not prevent saving the editable document. */ }
    }
    wx.setStorageSync(key, [entry, ...all.filter(item => item !== old)])
  } catch (error) {
    if (!reuse) removeFile(photo)
    removeFile(entry.thumbnail)
    throw error
  }
  if (old) {
    if (!reuse) removeFile(old.doc.photo)
    removeFile(old.thumbnail)
  }
  return entry
}

function remove(id) {
  const all = list()
  const entry = all.find(item => item.id === id)
  if (!entry) return
  wx.setStorageSync(key, all.filter(item => item.id !== id))
  removeFile(entry.doc.photo)
  removeFile(entry.thumbnail)
}

module.exports = { list, save, remove }
