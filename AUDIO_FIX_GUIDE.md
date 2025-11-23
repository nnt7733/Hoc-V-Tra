# 🔊 Audio Fix Guide - Cambridge Dictionary

## ✅ Đã cải thiện

### 1. **Enhanced Audio URL Extraction** (`electron.js`)

**Multiple Methods để tìm audio:**
```javascript
// Method 1: Find all source[type="audio/mpeg"] (primary)
// Method 2: Find in UK/US specific sections
// Method 3: Find in audio elements
// + Debug logging để track
```

**Improvements:**
- ✅ Handle relative URLs (`/audio/...` → full URL)
- ✅ Handle protocol-relative URLs (`//dictionary...` → `https://...`)
- ✅ Multiple fallback methods
- ✅ Debug logging để track audio sources

### 2. **Improved Audio Playback** (`DictionaryPage.tsx`)

**Features:**
- ✅ Better error handling
- ✅ Loading states
- ✅ Error messages cho user
- ✅ Console logging để debug
- ✅ Visual indicators (✓ khi có audio)

---

## 🐛 Debug Audio Issues

### Step 1: Check Console Logs

Khi search từ, check console trong DevTools:

```
[Dictionary] Total audio sources found: X
[Dictionary] Audio source 1: /us/pronunciation/english/hello
[Dictionary] Audio source 2: /uk/pronunciation/english/hello
[Dictionary] Final audio URLs: { uk: '...', us: '...' }
```

### Step 2: Verify Audio URLs

1. Mở DevTools (F12)
2. Search một từ (ví dụ: "hello")
3. Check console logs
4. Copy audio URL từ log
5. Paste vào browser để test

**Expected format:**
```
https://dictionary.cambridge.org/us/pronunciation/english/hello
https://dictionary.cambridge.org/uk/pronunciation/english/hello
```

### Step 3: Test Audio URL Directly

Nếu URL có trong log nhưng không phát được:

1. Copy URL từ console
2. Paste vào browser address bar
3. Nếu download được → URL đúng
4. Nếu 404/403 → Cambridge đã thay đổi structure

---

## 🔧 Common Issues & Fixes

### Issue 1: "Audio không khả dụng"

**Nguyên nhân:**
- Cambridge Dictionary không có audio cho từ đó
- HTML structure đã thay đổi
- Audio elements không được tìm thấy

**Fix:**
- Check console logs để xem có tìm thấy audio sources không
- Thử từ khác (ví dụ: "hello", "world")
- Nếu vẫn không có → Cambridge có thể đã thay đổi structure

### Issue 2: "Audio URL sai format"

**Nguyên nhân:**
- Relative URL không được convert đúng
- Missing protocol

**Fix:**
- Code đã handle: `src.startsWith('http') ? src : 'https://dictionary.cambridge.org' + src`
- Check console để verify URL format

### Issue 3: "Audio không phát được"

**Nguyên nhân:**
- CORS issues
- Network error
- Browser autoplay policy

**Fix:**
- Check browser console cho CORS errors
- User cần interact với page trước (click button)
- Check network tab trong DevTools

### Issue 4: "Audio phát sai (UK/US)"

**Nguyên nhân:**
- Logic tìm audio không đúng
- Cambridge đã thay đổi class names

**Fix:**
- Check console logs để xem audio nào được tìm thấy
- Verify URL có chứa 'uk' hoặc 'us'
- Có thể cần update selectors

---

## 🧪 Test Cases

### Test 1: Common Words
```
hello → Should have UK/US audio
world → Should have UK/US audio
computer → Should have UK/US audio
```

### Test 2: Check Console
```
1. Open DevTools (F12)
2. Go to Console tab
3. Search word
4. Look for:
   - "[Dictionary] Total audio sources found: X"
   - "[Dictionary] Final audio URLs: ..."
   - "[UI] Playing UK/US audio: ..."
```

### Test 3: Network Tab
```
1. Open DevTools → Network tab
2. Search word
3. Click audio button
4. Check if audio request appears
5. Check status code (should be 200)
```

---

## 🔍 Advanced Debugging

### Check HTML Structure

Nếu audio không tìm thấy, có thể Cambridge đã thay đổi HTML:

1. Open Cambridge Dictionary trong browser:
   https://dictionary.cambridge.org/dictionary/english/hello

2. Inspect audio elements:
   - Right-click → Inspect
   - Find `<audio>` or `<source>` tags
   - Check attributes

3. Update selectors trong `electron.js` nếu cần

### Alternative Audio Sources

Nếu Cambridge audio không work, có thể:
1. Use TTS (Text-to-Speech) fallback
2. Use alternative dictionary APIs
3. Cache audio files locally

---

## 📊 Expected Behavior

### ✅ Working:
- Console shows audio URLs found
- Audio button enabled (not disabled)
- Click button → Audio plays
- No errors in console

### ❌ Not Working:
- Console shows "NOT FOUND"
- Audio button disabled
- Click button → Nothing happens
- Errors in console

---

## 🚀 Quick Fix Checklist

- [ ] Check console logs khi search
- [ ] Verify audio URLs format
- [ ] Test URL trong browser
- [ ] Check network tab khi click audio
- [ ] Verify CORS không block
- [ ] Check browser autoplay policy
- [ ] Try different words
- [ ] Check Cambridge website structure

---

## 💡 Next Steps

Nếu audio vẫn không work sau khi check:

1. **Update Selectors:**
   - Cambridge có thể đã thay đổi HTML structure
   - Cần inspect website và update selectors

2. **Add TTS Fallback:**
   - Use Web Speech API
   - Fallback khi Cambridge audio không có

3. **Cache Audio:**
   - Download và cache audio files locally
   - Play từ cache thay vì remote URL

---

**Check console logs để debug! 🔍**

