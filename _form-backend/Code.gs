/* bjarkan.com contact form -> Inbox of miks@bjarkan.com.
   Google Apps Script web app "bjarkan.com form", owned by miks@bjarkan.com.
   Needs: Services > Gmail API (advanced service), and in appsscript.json
   "oauthScopes": ["https://www.googleapis.com/auth/gmail.insert"].
   Deploy: Web app, Execute as: Me, Who has access: Anyone. The /exec URL is ENDPOINT in assets/site.js.

   Why insert and not send: mail the account sends to itself (also to its alias info@)
   only shows under Sent. Inserting puts the request in the Inbox as unread, and
   Reply goes to the visitor through Reply-To. */
var MAX_PER_HOUR = 30;

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.website) return out('ok'); // honeypot filled: a bot
    var email = String(d.email || '').trim();
    if (!/^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/.test(email) || !d.company || !d.name || !d.part) return out('invalid');

    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('n') || 0);
    if (n >= MAX_PER_HOUR) return out('busy');
    cache.put('n', String(n + 1), 3600);

    var cut = function (v, len) { return String(v || '').replace(/\r/g, '').slice(0, len); };
    var topic = d.topic === 'partner' ? 'Partner' : 'Price';
    var subject = '[' + topic + '] ' + cut(d.company, 80) + ' / ' + cut(d.name, 60);
    var body = [
      'Topic: ' + topic,
      'Company: ' + cut(d.company, 200),
      'Name: ' + cut(d.name, 200),
      'Email: ' + email,
      'Phone: ' + cut(d.phone, 60),
      'Language: ' + cut(d.lang, 10),
      'Page: ' + cut(d.page, 300),
      '',
      cut(d.part, 8000)
    ].join('\r\n');

    var b64 = function (s) { return Utilities.base64Encode(s, Utilities.Charset.UTF_8); };
    var raw = [
      'From: "bjarkan.com form" <miks@bjarkan.com>',
      'To: info@bjarkan.com',
      'Reply-To: ' + email,
      'Subject: =?UTF-8?B?' + b64(subject.replace(/\n/g, ' ')) + '?=',
      'Date: ' + Utilities.formatDate(new Date(), 'GMT', 'EEE, dd MMM yyyy HH:mm:ss Z'),
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      b64(body).replace(/.{76}/g, '$&\r\n')
    ].join('\r\n');

    Gmail.Users.Messages.insert({ labelIds: ['INBOX', 'UNREAD'] }, 'me',
      Utilities.newBlob(raw, 'message/rfc822'), { internalDateSource: 'receivedTime' });
    return out('ok');
  } catch (err) {
    console.error(err);
    return out('error');
  }
}

function doGet() { return out('alive'); }

function out(s) {
  return ContentService.createTextOutput(JSON.stringify({ result: s })).setMimeType(ContentService.MimeType.JSON);
}
