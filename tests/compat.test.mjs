/**
 * DSH 0.4.0-rc.1 兼容基线。
 *
 * 这些声明决定 DSH 是否装载插件，以及客户端实际拿到的运行时：
 *   - engines.dsh 单独决定兼容性，必须包含当前运行版本；
 *   - dsh 系 peer 与此对齐，避免把仅改版本门说成“仍支持旧契约”；
 *   - 当前 Web 客户端运行 React 19，DSH 要求 Node 24.22.3+ / 26.13.1+。
 *
 * 升级目标 DSH 版本时，这一组断言要随 package.json 一起更新；
 * 它们防止再出现“代码已适配，但清单还停在旧版本线”的整包被跳过。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function readManifest() {
  return JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'))
}

test('DSH 兼容基线：engines.dsh 与 dsh 系 peers 对齐当前 0.4.0-rc.1', async () => {
  const pkg = await readManifest()
  const range = pkg.engines?.dsh

  assert.equal(range, '^0.4.0-rc.1', 'engines.dsh 必须覆盖当前运行的 DSH 0.4.0-rc.1')

  const dshPeers = Object.entries(pkg.peerDependencies || {})
    .filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
  assert.ok(dshPeers.length > 0, '应当声明 DSH peerDependencies')
  for (const [name, peerRange] of dshPeers) {
    assert.equal(
      peerRange,
      range,
      `${name} 的 peer 范围应与 engines.dsh 一致；清单漂移会让声明与实际支持不符`,
    )
  }
})

test('DSH 0.4 运行时声明：React 19 与 Node 24.22.3+ / 26.13.1+', async () => {
  const pkg = await readManifest()

  assert.equal(pkg.engines?.node, '^24.22.3 || >=26.13.1', 'Node 范围应与当前 DSH 的运行时要求一致')
  assert.equal(pkg.peerDependencies?.react, '^19.3.1', '当前 Web 客户端只提供 React 19，不能再声明 React 18')
  assert.equal(pkg.peerDependencies?.['@deepseek-ai/cordis'], '^4.3.0', '关联服务键使用冒号需要 Cordis 4.3+')
})

test('Cordis 关联服务键迁移：客户端 inject 使用 remote:credentials，不保留旧点号键', async () => {
  const source = await fs.readFile(path.join(ROOT, 'lib', 'client.js'), 'utf8')
  const match = /const inject = (\[[^\]]*\])/.exec(source)
  assert.ok(match, '找不到 lib/client.js 的 inject 声明')
  assert.match(match[1], /'remote:credentials'/, '客户端必须注入 Cordis 冒号形式的关联服务键')
  assert.doesNotMatch(
    match[1],
    /'remote\.credentials'|'connection\.authentication'|'uiSession\./,
    'inject 不应再使用已弃用的点号关联服务键',
  )
})
