const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setOpenAtLogin: enabled => ipcRenderer.invoke('settings:set-open-at-login', enabled),
  setReminder: settings => ipcRenderer.invoke('settings:set-reminder', settings),
  fetchQuizlet: url => ipcRenderer.invoke('quizlet:fetch', url),
  
  // Dictionary APIs
  searchDictionary: word => ipcRenderer.invoke('dictionary:search', word),
  translateWithAI: (word, definitions, context) => 
    ipcRenderer.invoke('ai:translate', { word, definitions, context }),
  translateText: (text, useAI) => 
    ipcRenderer.invoke('translate:text', { text, useAI }),
  getSuggestions: (text) => ipcRenderer.invoke('dictionary:get-suggestions', text)
});
