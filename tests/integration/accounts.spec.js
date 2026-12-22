import { test, expect } from '@playwright/test';
import { authorizeAdd, openTestWorkspace, setTaskCompletion } from '../support/login.js';

async function signIn(page, email, name='Test Cleaner') {
  await openTestWorkspace(page, email);
  await expect(page.locator('.category-tabs')).toBeVisible();
  await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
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

test('owner edits sync across devices and viewers cannot edit',async({page,browser,request})=>{
 test.setTimeout(120000);
 const email='titanbusinesspros@gmail.com';
 await page.goto('/');
 await signIn(page,email);
 await addProblem(page,'Loose handle');
 await solution(page,'Loose handle','Tighten the screws.',true);
 await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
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
 await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
 await addProblem(page,'Shared across accounts');
 await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.locator('#access-google')).toBeVisible();
 await signIn(page,`other-${Date.now()}@example.test`,'Other Cleaner');
 await expect(page.getByRole('checkbox',{name:'Clean and set the tables',exact:true})).toBeChecked();
 await expect(page.getByRole('button',{name:'Add problem',exact:true})).toBeHidden();
 await expect(page.getByRole('checkbox',{name:'Clean and set the tables',exact:true})).toBeDisabled();
 await page.getByRole('tab',{name:'Current known problems',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Shared across accounts',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Edit problem: Shared across accounts',exact:true})).toBeHidden();
 const viewerToken=await page.evaluate(async()=>{const {auth}=await import('/src/auth.js');return auth.currentUser.getIdToken();});
 const base='http://127.0.0.1:8080/v1/projects/demo-bk-w-app/databases/(default)/documents';
 const blocked={fields:{id:{stringValue:'viewer-attempt'},title:{stringValue:'Viewer attempt'},description:{stringValue:''},reportedAt:{integerValue:'1'},reportedBy:{stringValue:'Viewer'}}};
 expect((await request.patch(`${base}/restaurants/main/problems/viewer-attempt`,{headers:{Authorization:`Bearer ${viewerToken}`},data:blocked})).status()).toBe(403);
});

test('Firestore rules enforce ownership and validate solution updates',async({page,request})=>{
 await page.goto('/');await signIn(page,'titanbusinesspros@gmail.com');
 const {uid,token}=await page.evaluate(async()=>{const {auth}=await import('/src/auth.js');return {uid:auth.currentUser.uid,token:await auth.currentUser.getIdToken()};});
 const base='http://127.0.0.1:8080/v1/projects/demo-bk-w-app/databases/(default)/documents';
 const headers={Authorization:`Bearer ${token}`};
 expect((await request.get(`${base}/users/${uid}/problems`,{headers})).status()).toBe(200);
 expect((await request.get(`${base}/restaurants/main/problems`,{headers})).status()).toBe(200);
 expect((await request.get(`${base}/restaurants/main/problems`)).status()).toBe(403);
 expect((await request.get(`${base}/users/${uid}/goals`,{headers})).status()).toBe(200);
 expect((await request.get(`${base}/users/someone-else/goals`,{headers})).status()).toBe(403);
 expect((await request.get(`${base}/users/someone-else/problems`,{headers})).status()).toBe(403);
 expect((await request.get(`${base}/users/${uid}/problems`)).status()).toBe(403);
 const emailAccount=await request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-test-key',{data:{email:`password-only-${Date.now()}@example.test`,password:'emulator-only-test-password',returnSecureToken:true}});
 expect(emailAccount.status()).toBe(200);
 const nonGoogle=await emailAccount.json();
 expect((await request.get(`${base}/users/${nonGoogle.localId}/problems`,{headers:{Authorization:`Bearer ${nonGoogle.idToken}`}})).status()).toBe(403);
 expect((await request.get(`${base}/restaurants/main/problems`,{headers:{Authorization:`Bearer ${nonGoogle.idToken}`}})).status()).toBe(403);
 const problem={fields:{id:{stringValue:'handle'},title:{stringValue:'Loose handle'},description:{stringValue:''},reportedAt:{integerValue:'1'},reportedBy:{stringValue:'Test Cleaner'},solution:{stringValue:'Tighten screws'},status:{stringValue:'resolved'},solutionAt:{integerValue:'2'},solutionBy:{stringValue:'Test Cleaner'}}};
 expect((await request.patch(`${base}/users/${uid}/problems/handle`,{headers,data:problem})).status()).toBe(200);
 expect((await request.patch(`${base}/restaurants/main/problems/handle`,{headers,data:problem})).status()).toBe(200);
 const goal={fields:{...problem.fields,id:{stringValue:'welcome'},title:{stringValue:'Greet guests promptly'}}};
 expect((await request.patch(`${base}/users/${uid}/goals/welcome`,{headers,data:goal})).status()).toBe(200);
 expect((await request.patch(`${base}/users/someone-else/problems/handle`,{headers,data:problem})).status()).toBe(403);
 for(const invalid of [{solution:{stringValue:'x'.repeat(1001)}},{solution:{stringValue:''}},{status:{stringValue:'invalid'}}]) expect((await request.patch(`${base}/users/${uid}/problems/handle`,{headers,data:{fields:{...problem.fields,...invalid}}})).status()).toBe(403);
});

test('recovers earlier posts after a failed first import and shares every category', async ({page, browser}) => {
 await page.goto('/');
 await signIn(page, 'titanbusinesspros@gmail.com');
 const title = `Existing problem ${Date.now()}`;
 await page.evaluate(async (title) => {
   const {auth} = await import('/src/auth.js');
   const uid = auth.currentUser.uid;
   const id = crypto.randomUUID();
   const goalId = crypto.randomUUID();
   const topicId = crypto.randomUUID();
   const taskId = crypto.randomUUID();
   const {localDate} = await import('/src/schedule.js');
   const today = localDate();
   localStorage.setItem(`bk-w-app:cleaning:v1:${uid}`, JSON.stringify({
     tasks: {[taskId]: {id: taskId, title: `${title} task`, description: '', phase: 'opening', minutes: 5, frequency: 'daily', weekday: 0, startsOn: '2020-01-01', area: 'dining-room', assignedTo: '', custom: true}},
     problems: {[id]: {id, title, description: '', reportedAt: Date.now(), reportedBy: 'Original browser'}},
     goals: {[goalId]: {id: goalId, title: `${title} goal`, description: '', reportedAt: Date.now(), reportedBy: 'Original browser'}},
     topics: {[topicId]: {id: topicId, title: `${title} morale`, body: 'Shared with the team', createdAt: Date.now(), category: 'team-morale'}},
     completions: {[today]: {[taskId]: {completed: true, completedAt: Date.now(), completedBy: 'Original browser'}}}, pending: {},
   }));
   localStorage.setItem(`bk-w-app:shared-imported:v1:${uid}`, '1');
   localStorage.removeItem(`bk-w-app:shared-imported:v2:${uid}`);
 }, title);
 await page.reload();
 await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
 await page.getByRole('tab',{name:'Current known problems',exact:true}).click();
 await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
 const otherContext = await browser.newContext({baseURL:'http://127.0.0.1:4174'});
 try {
   const other = await otherContext.newPage();
   await other.goto('/#problems');
   await signIn(other, `viewer-${Date.now()}@example.test`, 'Other Cleaner');
   await other.getByRole('tab',{name:'Dining room',exact:true}).click();
   await expect(other.getByRole('checkbox',{name:`${title} task`,exact:true})).toBeChecked();
   await other.getByRole('tab',{name:'Current known problems',exact:true}).click();
   await expect(other.getByRole('heading',{name:title,exact:true})).toBeVisible();
   await other.getByRole('tab',{name:'Customer Service Goals',exact:true}).click();
   await expect(other.getByRole('heading',{name:`${title} goal`,exact:true})).toBeVisible();
   await other.getByRole('tab',{name:'Team Morale',exact:true}).click();
   await expect(other.getByRole('heading',{name:`${title} morale`,exact:true})).toBeVisible();
 } finally { await otherContext.close(); }
});

test('offline problems and solutions sync after reconnect and remain after reload',async({page,context})=>{
 await page.goto('/');await signIn(page,'titanbusinesspros@gmail.com');
 await context.setOffline(true);
 await addProblem(page,'Offline handle');
 await solution(page,'Offline handle','Replace the handle.',true);
 await expect(page.locator('.problem-status')).toHaveText('Resolved');
 await context.setOffline(false);
 await expect(page.locator('#save-status')).toContainText('Saved to the restaurant workspace');
 await page.reload();
 await expect(page.locator('.problem-solution')).toContainText('Replace the handle.');
 await expect(page.locator('.problem-status')).toHaveText('Resolved');
});
