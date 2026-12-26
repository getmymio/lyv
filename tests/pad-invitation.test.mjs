import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pairingInvitation} from '../public/pad-setup.js';
import qrcode from '../public/vendor/qrcode-generator/qrcode.mjs';

const sample={enabled:true,mode:'live',url:'http://192.168.255.254:65535/',
  code:'aX9_-U9zEqD_B-abcde012',manualCode:'00123456',expiresAt:9000};

test('the QR matrix represents the complete fragment invitation, preserving the separate manual code',()=>{
  const link='http://192.168.255.254:65535/#pair=aX9_-U9zEqD_B-abcde012';
  const invitation=pairingInvitation(sample,'live',100);
  assert.equal(invitation.href,link);
  assert.equal(invitation.manualCode,'00123456');
  const qr=qrcode(0,'M');
  qr.addData(link,'Byte');
  qr.make();
  assert.equal(invitation.svg.match(/<path d="([^"]+)"/)[1],qr.createSvgTag(5).match(/<path d="([^"]+)"/)[1]);
  assert.doesNotMatch(invitation.svg,/https?:\/\/(?!www\.w3\.org)|00123456|aX9_|<image|href=|src=/);
  assert.equal(new URL(invitation.href).search,'');
});

test('expired, disabled, consumed and wrong-mode codes cannot be displayed',()=>{
  for(const change of [{enabled:false},{code:null},{expiresAt:100},{mode:'rehearsal'}])
    assert.equal(pairingInvitation({...sample,...change},'live',100),null);
  assert.equal(pairingInvitation(sample,'rehearsal',100),null);
});

test('older servers can pair manually using the original code',()=>{
  const legacy=pairingInvitation({...sample,manualCode:undefined},'live',100);
  assert.equal(legacy.manualCode,sample.code);
});
