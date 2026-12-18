import { test, expect } from '@playwright/test';

test('the production build loads under the Pages path and blocks protected routes before sign-in',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto('./#problems');expect(response.status()).toBe(200);
 await expect(page.getByRole('button',{name:'Sign in with Google',exact:true})).toBeVisible();
 await expect(page.locator('.category-tabs')).toHaveCount(0);
 await expect(page.locator('#problems-list')).toHaveCount(0);
 expect(await page.locator('script[type="module"]').getAttribute('src')).toMatch(/^\/BK-W-APP\/assets\/.*\.js$/);
 const image=page.locator('.access-art img');await expect(image).toBeVisible();
 expect(await image.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 await page.reload();await expect(page.locator('#access-google')).toBeVisible();
 expect(errors).toEqual([]);
});

test('the live entry page supports Spanish, readable text, and sign-in error recovery',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:'Español',exact:true}).click();
 await expect(page.getByRole('button',{name:'Iniciar sesión con Google',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(await page.locator('.access-description').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(17);
 await page.evaluate(()=>{window.open=()=>null;});
 await page.getByRole('button',{name:'Iniciar sesión con Google',exact:true}).click();
 await expect(page.locator('#access-error')).toContainText('Tu navegador bloqueó la ventana de Google');
 await expect(page.locator('.category-tabs')).toHaveCount(0);
});

test('cancelling Google sign-in keeps the workspace locked',async({page})=>{
 await page.goto('./');
 const popupPromise=page.waitForEvent('popup');
 await page.getByRole('button',{name:'Sign in with Google',exact:true}).click();
 const popup=await popupPromise;
 await popup.close();
 await expect(page.locator('#access-error')).toContainText('Sign-in was cancelled. Sign in with Google to continue.');
 await expect(page.locator('.category-tabs')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Sign in with Google',exact:true})).toBeEnabled();
});
