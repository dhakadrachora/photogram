import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('signed-out root and member routes share Google login gate with no marketing fallback',()=>{
 const code=read('components/layout/AppLayout.tsx');
 assert.ok(code.includes('if (!user) return <GoogleSignIn'));
 assert.ok(!code.includes('<PublicHome'));
 assert.ok(!code.includes('pg-public-preview'));
 assert.ok(!code.includes("pathname === '/battle' ||"));
 assert.ok(code.includes('takeGoogleReturn'));
});
test('login, signup and forgot links use one OAuth button without a password form',()=>{
 const login=read('app/login/page.tsx');
 const gate=read('components/auth/GoogleSignIn.tsx');
 assert.ok(login.includes('<GoogleSignIn'));
 assert.ok(!login.includes('type="password"'));
 assert.ok(!login.includes("mode === 'signup'"));
 assert.ok(gate.includes("provider: 'google'"));
 assert.ok(gate.includes('Continue with Google'));
 assert.ok(gate.includes('safeAuthReturnPath'));
 assert.ok(gate.includes('/terms')&&gate.includes('/privacy'));
 assert.ok(!read('app/settings/page.tsx').includes('type="password"'));
});
