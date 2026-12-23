import { spawnSync } from 'node:child_process';
import { debuglog } from 'node:util';

// This file is copied on its own into the Orca service. Only the trusted local service
// opens entries. Never interpolate names or values into the program or its arguments.
const program = `
ObjC.import('Foundation')
ObjC.import('Security')

function run() {
  const raw = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  const request = JSON.parse(ObjC.unwrap($.NSString.alloc.initWithDataEncoding(raw, $.NSUTF8StringEncoding)))
  const query = $.NSMutableDictionary.alloc.init
  query.setObjectForKey(ObjC.castRefToObject($.kSecClassGenericPassword), ObjC.castRefToObject($.kSecClass))
  query.setObjectForKey($(request.service), ObjC.castRefToObject($.kSecAttrService))
  query.setObjectForKey($(request.account), ObjC.castRefToObject($.kSecAttrAccount))

  if (request.operation === 'get') {
    query.setObjectForKey($(true), ObjC.castRefToObject($.kSecReturnData))
    query.setObjectForKey(ObjC.castRefToObject($.kSecMatchLimitOne), ObjC.castRefToObject($.kSecMatchLimit))
    const result = Ref()
    const status = $.SecItemCopyMatching(query, result)
    if (status !== 0) return JSON.stringify([status])
    const bytes = ObjC.castRefToObject(result[0])
    return JSON.stringify([0, ObjC.unwrap(bytes.base64EncodedStringWithOptions(0))])
  }
  if (request.operation === 'delete') return JSON.stringify([$.SecItemDelete(query)])
  if (request.operation !== 'set') throw new Error('Invalid operation')

  // Preserve the existing item's access controls. A concurrent insert after a miss
  // is a conflict, never a reason to overwrite, delete or retry.
  const change = $.NSMutableDictionary.alloc.init
  const key = ObjC.castRefToObject($.kSecValueData)
  const value = $(request.value).dataUsingEncoding($.NSUTF8StringEncoding)
  change.setObjectForKey(value, key)
  const status = $.SecItemUpdate(query, change)
  if (status !== -25300) return JSON.stringify([status])
  query.setObjectForKey(value, key)
  return JSON.stringify([$.SecItemAdd(query, null)])
}
`;

function allowed(service, account) {
  return (
    (service === 'agent-productivity' && account === 'github-app-user-token') ||
    (service === 'agent-productivity-work-review' &&
      typeof account === 'string' &&
      /^[0-9a-f]{64}$/.test(account))
  );
}

const unavailable = () => new Error('Keychain unavailable');
const childDebug = debuglog('child_process');

export class Entry {
  #service;
  #account;
  #run;

  constructor(service, account, run = spawnSync) {
    if (!allowed(service, account)) throw unavailable();
    this.#service = service;
    this.#account = account;
    this.#run = run;
  }

  #invoke(operation, value) {
    // NODE_DEBUG=child_process dumps spawnSync options, including stdin.
    if (childDebug.enabled || (this.#run === spawnSync && process.platform !== 'darwin')) {
      throw unavailable();
    }
    try {
      const result = this.#run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', program], {
        input: JSON.stringify({ operation, service: this.#service, account: this.#account, value }),
        env: {},
        shell: false,
        stdio: ['pipe', 'pipe', 'ignore'],
        maxBuffer: 1024 * 1024,
        timeout: 30_000,
        killSignal: 'SIGKILL',
      });
      if (result.error || result.status !== 0 || result.signal !== null) throw unavailable();
      if (!Buffer.isBuffer(result.stdout)) throw unavailable();
      const text = result.stdout.toString('utf8');
      if (text === '[-25300]\n' && operation !== 'set') return operation === 'get' ? null : false;
      if (operation !== 'get') {
        if (text !== '[0]\n') throw unavailable();
        return operation === 'delete' ? true : undefined;
      }

      // osascript writes exactly one JSON line. Keep binary data intact through JXA,
      // then reject malformed base64 and invalid UTF-8 instead of repairing credentials.
      const [status, data] = JSON.parse(text);
      if (status !== 0 || typeof data !== 'string') throw unavailable();
      const bytes = Buffer.from(data, 'base64');
      if (text !== JSON.stringify([0, bytes.toString('base64')]) + '\n') throw unavailable();
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      // Neither subprocess diagnostics nor JSON parser errors are safe to propagate.
      throw unavailable();
    }
  }

  getPassword() {
    return this.#invoke('get');
  }

  setPassword(value) {
    if (typeof value !== 'string' || !value.isWellFormed()) throw unavailable();
    this.#invoke('set', value);
  }

  deletePassword() {
    return this.#invoke('delete');
  }
}
