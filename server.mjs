import {createServer} from 'node:http'
import {handler} from './assistant-api.mjs'
createServer(handler()).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
