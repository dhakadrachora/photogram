import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getGrievanceContact } from '../lib/grievanceContact.ts';

const configured = {
  PHOTOGRAM_GRIEVANCE_CONTACT_VERIFIED: 'true',
  PHOTOGRAM_GRIEVANCE_NAME: '  Example Officer  ',
  PHOTOGRAM_GRIEVANCE_EMAIL: '  safety@example.com  ',
};
test('opt-in exposes the verified public contact only', () => {
  assert.deepEqual(getGrievanceContact(configured), {name: 'Example Officer', email: 'safety@example.com'});
  assert.equal(getGrievanceContact({...configured, PHOTOGRAM_GRIEVANCE_CONTACT_VERIFIED: 'false'}), null);
  assert.equal(getGrievanceContact({}), null);
});
test('fails closed on missing identity or injected mailto parameters', () => {
  for (const email of ['safety@example.com?bcc=who@example.com','a@example.com\r\nBcc: b@example.com','a@example','', 'mailto:safety@example.com']) {
    assert.equal(getGrievanceContact({...configured,PHOTOGRAM_GRIEVANCE_EMAIL:email}), null);
  }
  assert.equal(getGrievanceContact({...configured,PHOTOGRAM_GRIEVANCE_NAME:'\n'}), null);
});
