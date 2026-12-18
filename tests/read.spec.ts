import {test,expect} from '@playwright/test'
import {books} from './books'
test('read originals',async({page})=>{
 page.on('pageerror',e=>console.log(e.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,220))})
 const requests:string[]=[]
 page.on('request',r=>{if(r.url().includes('example.invalid'))requests.push(r.url())})
 await page.goto('/')
 await page.locator('input[type=file]').first().setInputFiles(await books())
 await page.getByText('The Coast').first().click({timeout:10000})
 await expect(page.locator('.textLayer').first()).toContainText('tide 1')
 await page.getByText('Second').click()
 await expect(page.locator('.textLayer').first()).toContainText('tide 2')
 await page.getByText('Library',{exact:true}).first().click()
 await page.getByText('The Island Journal').first().click()
 await expect(page.locator('footer')).toContainText('Harbour')
 await page.getByText('Second').click()
 await expect(page.locator('footer')).toContainText('Arrival')
 expect(await page.evaluate(()=>Reflect.get(window,'hacked'))).toBeFalsy()
 expect(requests).toEqual([])
})
