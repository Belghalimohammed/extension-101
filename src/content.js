// Content script for Toolkit Features
function applyReadingMode() {
  document.body.style.backgroundColor = '#1e1e1e !important';
  document.body.style.color = '#e0e0e0 !important';
}

function toggleCSSOutline() {
  const id = 'toolkit-css-outline';
  let style = document.getElementById(id);
  if (style) {
    style.remove();
  } else {
    style = document.createElement('style');
    style.id = id;
    style.innerHTML = '* { outline: 1px solid red !important; }';
    document.head.appendChild(style);
  }
}

function forcePictureInPicture() {
  const video = document.querySelector('video');
  if (video) {
    video.requestPictureInPicture().catch(console.error);
  } else {
    alert("No video found on this page.");
  }
}

function applyBionicReading() {
  const id = 'toolkit-bionic-reading';
  let style = document.getElementById(id);
  if (style) {
    // Revert logic is complex for innerHTML modification, 
    // so we just reload or use a more sophisticated method.
    // For this simple version, we'll just apply it.
    window.location.reload(); 
    return;
  }

  const paragraphs = document.querySelectorAll('p, article, section');
  paragraphs.forEach(p => {
    p.innerHTML = p.innerText.split(' ').map(word => {
      if (word.length <= 1) return word;
      const mid = Math.ceil(word.length / 2);
      return `<b>${word.slice(0, mid)}</b>${word.slice(mid)}`;
    }).join(' ');
  });
  
  style = document.createElement('div');
  style.id = id;
  document.body.appendChild(style);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggleReadingMode') {
    applyReadingMode();
    sendResponse({ success: true });
  } else if (request.action === 'getSelection') {
    sendResponse({ selection: window.getSelection().toString() });
  } else if (request.action === 'toggleOutline') {
    toggleCSSOutline();
    sendResponse({ success: true });
  } else if (request.action === 'forcePiP') {
    forcePictureInPicture();
    sendResponse({ success: true });
  } else if (request.action === 'bionicReading') {
    applyBionicReading();
    sendResponse({ success: true });
  }
  return true;
});
