import {defineConfig} from '@playwright/test'
export default defineConfig({actionTimeout:9000,testDir:'tests',timeout:60000,use:{baseURL:process.env.URL||'http://127.0.0.1:5173',viewport:{width:1280,height:800}},workers:1})
