// Settings shared by both Pack Planner pages.
window.HAVEN_CONFIG = {
  // The "Dog Database" tab, published to the web as CSV. The only thing read from the haven_dogs sheet.
  DOGS_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTG0bZM1HIGqsGP3_XLtVJrWUqkxFtjhWNo_PZaQwi3whIdhFYc7co7lJJ8dHboP5nqz3SXQ_UkAA3f/pub?gid=0&single=true&output=csv',
  // The web address of the small Google Apps Script that saves and lists published plans,
  // comments and discussion messages (see apps-script.gs). Not a secret.
  BUILDS_API_URL: 'https://script.google.com/macros/s/AKfycbxh4tmJFERvv12h24fGLjhsFZwq-mxZ714dFLYdvk66q2PKZAu5Zkb8CUAtHOwcIigQ/exec',
  // How often the pages check for changes, in seconds.
  POLL_SECONDS: 60
};
// Add ?sample=1 to a page address to try it with made-up dogs and plans from shared/sample/.
