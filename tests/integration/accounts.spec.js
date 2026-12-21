import { test, expect } from '@playwright/test';
import { authorizeAdd, setTaskCompletion } from '../support/login.js';

async function signIn(page, email, name='Test Cleaner') {
  const popupPromise=page.waitForEvent('popup');
  await page.getByRole('button',{name:'Sign in with Google',exact:true}).click();
  const popup=await popupPromise;
  await expect(popup.locator('#title')).toContainText('Google.com');
  await popup.getByText('Add new account',{exact:true}).waitFor();
  const existing=popup.getByText(email,{exact:true});
  if(await existing.count()) await existing.click();
  else {
    await popup.getByText('Add new account',{exact:true}).click();
    await popup.locator('#email-input').fill(email);
    await popup.locator('#display-name-input').fill(name);
    await popup.getByRole('button',{name:'Sign in with Google.com',exact:true}).click();
  }
  await expect(page.getByLabel('Restaurant password',{exact:true})).toBeVisible();
  await expect(page.locator('.category-tabs')).toHaveCount(0);
  await page.getByLabel('Restaurant password',{exact:true}).fill('#Br549');
  await page.getByRole('button',{name:'Enter app',exact:true}).click();
  await expect(page.locator('.category-tabs')).toBeVisible();
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
}
async function addProblem(page,title){
 await page.getByRole('tab',{name:'Current known problems',exact:true}).click();
 await page.getByRole('button',{name:'Add problem',exact:true}).click();
 await authorizeAdd(page);
 await page.getByLabel('Problem name',{exact:true}).fill(title);
 await page.getByRole('button',{name:'Add to problems',exact:true}).click();
 await page.getByRole('button',{name:'Dismiss notification'}).click();
}
async function solution(page,title,text,resolved){
 await page.getByRole('button',{name:new RegExp('(Add|Edit) solution for '+title)}).click();
 await page.getByLabel('Solution',{exact:true}).fill(text);
 await page.getByLabel('Mark this problem as resolved',{exact:true}).setChecked(resolved);
 await page.getByRole('button',{name:'Save solution',exact:true}).click();
 await page.getByRole('button',{name:'Dismiss notification'}).click();
}

test('Google and password entry, cross-device solution sync, sign-out, and account isolation',async({page,browser})=>{
 test.setTimeout(120000);
 const email=`cleaner-${Date.now()}@example.test`;
 await page.goto('/');
 await signIn(page,email);
 await addProblem(page,'Loose handle');
 await solution(page,'Loose handle','Tighten the screws.',true);
 await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
 const secondContext=await browser.newContext({baseURL:'http://127.0.0.1:4174'});
 try{
   const second=await secondContext.newPage();await second.goto('/#problems');
   await signIn(second,email);
   await expect(second.locator('.problem-solution')).toContainText('Tighten the screws.');
   await expect(second.locator('.problem-status')).toHaveText('Resolved');
   await solution(second,'Loose handle','Order a new latch.',false);
   await expect(page.locator('.problem-solution')).toContainText('Order a new latch.');
   await expect(page.locator('.problem-status')).toHaveText('Open');
   await second.getByRole('button',{name:'Delete problem: Loose handle',exact:true}).click();
   await second.locator('#delete-dialog').getByLabel('Security code',{exact:true}).fill('2442');
   await second.getByRole('button',{name:'Delete problem',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Loose handle',exact:true})).toHaveCount(0);
 }finally{await secondContext.close();}
 await page.getByRole('tab',{name:'Dining room',exact:true}).click();
 await setTaskCompletion(page, page.getByRole('checkbox',{name:'Clean and set the tables',exact:true}), true);
 await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.locator('#access-google')).toBeVisible();
 await signIn(page,`other-${Date.now()}@example.test`,'Other Cleaner');
 await expect(page.getByRole('checkbox',{name:'Clean and set the tables',exact:true})).not.toBeChecked();
 await page.getByRole('tab',{name:'Current known problems',exact:true}).click();
 await expect(page.getByRole('heading',{name:'No known problems',exact:true})).toBeVisible();
});

test('Firestore rules enforce ownership and validate solution updates',async({page,request})=>{
 await page.goto('/');await signIn(page,`rules-${Date.now()}@example.test`);
 const {uid,token}=await page.evaluate(async()=>{const {auth}=await import('/src/auth.js');return {uid:auth.currentUser.uid,token:await auth.currentUser.getIdToken()};});
 const base='http://127.0.0.1:8080/v1/projects/demo-bk-w-app/databases/(default)/documents';
 const headers={Authorization:`Bearer ${token}`};
 expect((await request.get(`${base}/users/${uid}/problems`,{headers})).status()).toBe(200);
 expect((await request.get(`${base}/users/${uid}/goals`,{headers})).status()).toBe(200);
 expect((await request.get(`${base}/users/someone-else/goals`,{headers})).status()).toBe(403);
 expect((await request.get(`${base}/users/someone-else/problems`,{headers})).status()).toBe(403);
 expect((await request.get(`${base}/users/${uid}/problems`)).status()).toBe(403);
 const emailAccount=await request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-test-key',{data:{email:`password-only-${Date.now()}@example.test`,password:'emulator-only-test-password',returnSecureToken:true}});
 expect(emailAccount.status()).toBe(200);
 const nonGoogle=await emailAccount.json();
 expect((await request.get(`${base}/users/${nonGoogle.localId}/problems`,{headers:{Authorization:`Bearer ${nonGoogle.idToken}`}})).status()).toBe(403);
 const problem={fields:{id:{stringValue:'handle'},title:{stringValue:'Loose handle'},description:{stringValue:''},reportedAt:{integerValue:'1'},reportedBy:{stringValue:'Test Cleaner'},solution:{stringValue:'Tighten screws'},status:{stringValue:'resolved'},solutionAt:{integerValue:'2'},solutionBy:{stringValue:'Test Cleaner'}}};
 expect((await request.patch(`${base}/users/${uid}/problems/handle`,{headers,data:problem})).status()).toBe(200);
 const goal={fields:{...problem.fields,id:{stringValue:'welcome'},title:{stringValue:'Greet guests promptly'}}};
 expect((await request.patch(`${base}/users/${uid}/goals/welcome`,{headers,data:goal})).status()).toBe(200);
 expect((await request.patch(`${base}/users/someone-else/problems/handle`,{headers,data:problem})).status()).toBe(403);
 for(const invalid of [{solution:{stringValue:'x'.repeat(1001)}},{solution:{stringValue:''}},{status:{stringValue:'invalid'}}]) expect((await request.patch(`${base}/users/${uid}/problems/handle`,{headers,data:{fields:{...problem.fields,...invalid}}})).status()).toBe(403);
});

test('offline problems and solutions sync after reconnect and remain after reload',async({page,context})=>{
 await page.goto('/');await signIn(page,`offline-${Date.now()}@example.test`);
 await context.setOffline(true);
 await addProblem(page,'Offline handle');
 await solution(page,'Offline handle','Replace the handle.',true);
 await expect(page.locator('.problem-status')).toHaveText('Resolved');
 await context.setOffline(false);
 await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
 await page.reload();
 await expect(page.locator('.problem-solution')).toContainText('Replace the handle.');
 await expect(page.locator('.problem-status')).toHaveText('Resolved');
});
