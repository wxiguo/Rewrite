/*************************************

应用名称：京e行
脚本功能：修改返回数据
使用声明：⚠️仅供参考，🈲转载与售卖！

[rewrite_local]
^https?://api\.jingdrive\.cn/user_info.* url script-response-body https://raw.githubusercontent.com/wxiguo/Rewrite/main/jingdrive.js
^https?://api\.jingdrive\.cn/app/launch.* url script-response-body https://raw.githubusercontent.com/wxiguo/Rewrite/main/jingdrive.js

[mitm]
hostname = api.jingdrive.cn

*************************************/

// ==================== 1. 轻量级 AES 加密模块 ====================
// ==================== AES-128-CBC / PKCS#7 ====================
const AES = (() => {

    // 标准 AES S-Box，必须正好 256 个元素
    const SBOX = [
        0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
        0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
        0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
        0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
        0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
        0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
        0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
        0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
        0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
        0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
        0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
        0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
        0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
        0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
        0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
        0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
    ];

    const RCON = [
        0x00,0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36
    ];

    function utf8(str) {
        const out = [];

        for (const ch of str) {
            const cp = ch.codePointAt(0);

            if (cp <= 0x7f) {
                out.push(cp);
            } else if (cp <= 0x7ff) {
                out.push(
                    0xc0 | (cp >> 6),
                    0x80 | (cp & 0x3f)
                );
            } else if (cp <= 0xffff) {
                out.push(
                    0xe0 | (cp >> 12),
                    0x80 | ((cp >> 6) & 0x3f),
                    0x80 | (cp & 0x3f)
                );
            } else {
                out.push(
                    0xf0 | (cp >> 18),
                    0x80 | ((cp >> 12) & 0x3f),
                    0x80 | ((cp >> 6) & 0x3f),
                    0x80 | (cp & 0x3f)
                );
            }
        }

        return out;
    }

    function base64(bytes) {
        const chars =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

        let result = "";

        for (let i = 0; i < bytes.length; i += 3) {
            const a = bytes[i];
            const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
            const c = i + 2 < bytes.length ? bytes[i + 2] : 0;

            result += chars[a >> 2];
            result += chars[((a & 3) << 4) | (b >> 4)];
            result += i + 1 < bytes.length
                ? chars[((b & 15) << 2) | (c >> 6)]
                : "=";
            result += i + 2 < bytes.length
                ? chars[c & 63]
                : "=";
        }

        return result;
    }

    function xtime(x) {
        return ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff;
    }

    function expandKey(key) {
        if (key.length !== 16) {
            throw new Error("AES-128 key must be 16 bytes");
        }

        const w = new Uint8Array(176);

        for (let i = 0; i < 16; i++) {
            w[i] = key[i];
        }

        let bytesGenerated = 16;
        let rconIndex = 1;
        const temp = new Uint8Array(4);

        while (bytesGenerated < 176) {

            for (let i = 0; i < 4; i++) {
                temp[i] = w[bytesGenerated - 4 + i];
            }

            if (bytesGenerated % 16 === 0) {

                const t = temp[0];

                temp[0] = SBOX[temp[1]];
                temp[1] = SBOX[temp[2]];
                temp[2] = SBOX[temp[3]];
                temp[3] = SBOX[t];

                temp[0] ^= RCON[rconIndex++];
            }

            for (let i = 0; i < 4; i++) {
                w[bytesGenerated] =
                    w[bytesGenerated - 16] ^ temp[i];

                bytesGenerated++;
            }
        }

        return w;
    }

    function addRoundKey(state, key, round) {
        const offset = round * 16;

        for (let i = 0; i < 16; i++) {
            state[i] ^= key[offset + i];
        }
    }

    function subBytes(state) {
        for (let i = 0; i < 16; i++) {
            state[i] = SBOX[state[i]];
        }
    }

    function shiftRows(state) {
        const t = state.slice();

        state[0]  = t[0];
        state[4]  = t[4];
        state[8]  = t[8];
        state[12] = t[12];

        state[1]  = t[5];
        state[5]  = t[9];
        state[9]  = t[13];
        state[13] = t[1];

        state[2]  = t[10];
        state[6]  = t[14];
        state[10] = t[2];
        state[14] = t[6];

        state[3]  = t[15];
        state[7]  = t[3];
        state[11] = t[7];
        state[15] = t[11];
    }

    function mixColumns(state) {

        for (let c = 0; c < 4; c++) {

            const i = c * 4;

            const a = state[i];
            const b = state[i + 1];
            const c2 = state[i + 2];
            const d = state[i + 3];

            state[i] =
                xtime(a) ^
                (xtime(b) ^ b) ^
                c2 ^
                d;

            state[i + 1] =
                a ^
                xtime(b) ^
                (xtime(c2) ^ c2) ^
                d;

            state[i + 2] =
                a ^
                b ^
                xtime(c2) ^
                (xtime(d) ^ d);

            state[i + 3] =
                (xtime(a) ^ a) ^
                b ^
                c2 ^
                xtime(d);
        }
    }

    function encryptBlock(input, roundKeys) {

        const state = new Uint8Array(input);

        addRoundKey(state, roundKeys, 0);

        for (let round = 1; round <= 10; round++) {

            subBytes(state);
            shiftRows(state);

            if (round !== 10) {
                mixColumns(state);
            }

            addRoundKey(state, roundKeys, round);
        }

        return state;
    }

    function encryptCBC(plainText, keyText, ivText) {

        const data = utf8(plainText);
        const key = utf8(keyText);
        const iv = utf8(ivText);

        if (key.length !== 16) {
            throw new Error("Key must be 16 bytes");
        }

        if (iv.length !== 16) {
            throw new Error("IV must be 16 bytes");
        }

        // PKCS#7
        const pad = 16 - (data.length % 16);

        for (let i = 0; i < pad; i++) {
            data.push(pad);
        }

        const roundKeys = expandKey(key);

        let previous = iv.slice();
        const output = [];

        for (let offset = 0; offset < data.length; offset += 16) {

            const block = new Uint8Array(16);

            for (let i = 0; i < 16; i++) {
                block[i] =
                    data[offset + i] ^
                    previous[i];
            }

            const encrypted =
                encryptBlock(block, roundKeys);

            for (let i = 0; i < 16; i++) {
                output.push(encrypted[i]);
            }

            previous = Array.from(encrypted);
        }

        return base64(output);
    }


    const INV_SBOX = new Array(256);
    for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i;

    function gfMul(a, b) {
        let r = 0;
        while (b) {
            if (b & 1) r ^= a;
            a = xtime(a);
            b >>= 1;
        }
        return r & 0xff;
    }

    function invSubBytes(state) {
        for (let i = 0; i < 16; i++) state[i] = INV_SBOX[state[i]];
    }

    function invShiftRows(state) {
        const t = state.slice();
        state[0]=t[0]; state[4]=t[4]; state[8]=t[8]; state[12]=t[12];
        state[1]=t[13]; state[5]=t[1]; state[9]=t[5]; state[13]=t[9];
        state[2]=t[10]; state[6]=t[14]; state[10]=t[2]; state[14]=t[6];
        state[3]=t[7]; state[7]=t[11]; state[11]=t[15]; state[15]=t[3];
    }

    function invMixColumns(state) {
        for (let c = 0; c < 4; c++) {
            const i = c * 4;
            const a=state[i], b=state[i+1], c2=state[i+2], d=state[i+3];
            state[i]   = gfMul(a,14) ^ gfMul(b,11) ^ gfMul(c2,13) ^ gfMul(d,9);
            state[i+1] = gfMul(a,9)  ^ gfMul(b,14) ^ gfMul(c2,11) ^ gfMul(d,13);
            state[i+2] = gfMul(a,13) ^ gfMul(b,9)  ^ gfMul(c2,14) ^ gfMul(d,11);
            state[i+3] = gfMul(a,11) ^ gfMul(b,13) ^ gfMul(c2,9)  ^ gfMul(d,14);
        }
    }

    function decryptBlock(input, roundKeys) {
        const state = new Uint8Array(input);
        addRoundKey(state, roundKeys, 10);
        for (let round = 9; round >= 1; round--) {
            invShiftRows(state);
            invSubBytes(state);
            addRoundKey(state, roundKeys, round);
            invMixColumns(state);
        }
        invShiftRows(state);
        invSubBytes(state);
        addRoundKey(state, roundKeys, 0);
        return state;
    }

    function base64Decode(str) {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const clean = str.replace(/[^A-Za-z0-9+/=]/g, "");
        const out = [];
        for (let i = 0; i < clean.length; i += 4) {
            const a = chars.indexOf(clean[i]);
            const b = chars.indexOf(clean[i+1]);
            const c = clean[i+2] === "=" ? -1 : chars.indexOf(clean[i+2]);
            const d = clean[i+3] === "=" ? -1 : chars.indexOf(clean[i+3]);
            out.push(((a << 2) | (b >> 4)) & 0xff);
            if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 0xff);
            if (d >= 0) out.push((((c & 3) << 6) | d) & 0xff);
        }
        return out;
    }

    function utf8Decode(bytes) {
        let result = "";
        let i = 0;
        while (i < bytes.length) {
            const b = bytes[i];
            if (b < 0x80) { result += String.fromCharCode(b); i += 1; }
            else if ((b & 0xe0) === 0xc0) {
                result += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i+1] & 0x3f));
                i += 2;
            } else if ((b & 0xf0) === 0xe0) {
                result += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i+1] & 0x3f) << 6) | (bytes[i+2] & 0x3f));
                i += 3;
            } else {
                const cp = ((b & 0x07) << 18) | ((bytes[i+1] & 0x3f) << 12) | ((bytes[i+2] & 0x3f) << 6) | (bytes[i+3] & 0x3f);
                result += String.fromCodePoint(cp);
                i += 4;
            }
        }
        return result;
    }

    function decryptCBC(base64Text, keyText, ivText) {
        const data = base64Decode(base64Text);
        const key = utf8(keyText);
        const iv = utf8(ivText);
        if (key.length !== 16 || iv.length !== 16) throw new Error("Key/IV must be 16 bytes");
        if (data.length === 0 || data.length % 16 !== 0) throw new Error("Invalid ciphertext length");
        const roundKeys = expandKey(key);
        let previous = iv.slice();
        const output = [];
        for (let offset = 0; offset < data.length; offset += 16) {
            const block = data.slice(offset, offset + 16);
            const decrypted = decryptBlock(block, roundKeys);
            for (let i = 0; i < 16; i++) output.push(decrypted[i] ^ previous[i]);
            previous = block;
        }
        const pad = output[output.length - 1];
        if (pad < 1 || pad > 16) throw new Error("Invalid PKCS#7 padding");
        return utf8Decode(output.slice(0, output.length - pad));
    }

    return {
        encryptCBC,
        decryptCBC
    };
})();

// ==================== 2. 业务逻辑处理 ====================
// 原则：解密服务器真实返回，只改 VIP 相关字段，其余（包括版本号）原样保留。
// 解析或解密失败时直接放行原始响应，App 至少能正常使用，不再伪造整份数据。
const url = $request.url || "";
const KEY = "1234567890123456";
const IV  = "1234567890123456";

try {
    const outer = JSON.parse($response.body);
    const wasEncrypted = typeof outer.data === "string";
    const data = wasEncrypted
        ? JSON.parse(AES.decryptCBC(outer.data, KEY, IV))
        : outer.data;

    if (!data || typeof data !== "object") {
        $done({});
    } else {
        if (url.includes("/user_info")) {
            data.status = 1;
            data.vipExpiresDate = "4102415999000";
            data.isNewer = false;
        } else if (url.includes("/app/launch")) {
            // 服务器返回的 apiBaseUrl 是 https，App 对 api.jingdrive.cn 做了证书校验，
            // QX 的 MitM 证书会被拒（日志 mitm_error_code -9806），后续请求全部失败。
            // 保持旧版行为，把接口地址压回 http，脚本才能持续生效。
            // 1.8.3 可能换了字段名，递归把所有 jingdrive 的 https 地址压回 http
            (function downgrade(obj) {
                for (const k in obj) {
                    if (typeof obj[k] === "string") {
                        obj[k] = obj[k]
                            .replace("https://api.jingdrive.cn", "http://api.jingdrive.cn")
                            .replace("https://media.jingdrive.cn", "http://media.jingdrive.cn");
                    } else if (obj[k] && typeof obj[k] === "object") {
                        downgrade(obj[k]);
                    }
                }
            })(data);
            console.log("[jingdrive] launch keys: " + Object.keys(data).join(","));
            console.log("[jingdrive] version=" + data.version + " apiBaseUrl=" + data.apiBaseUrl);
            // 1.8.3 新增的安全开关：httpsBootstrapEnabled 会无视 apiBaseUrl 强制走 https，
            // 再叠加 App Attest / secureTransport，MitM 证书被拒后数据加载失败。
            // 旧版伪造数据没有这些字段（默认关）所以能用，这里显式关掉。
            data.httpsBootstrapEnabled = false;
            data.appAttestEnabled = false;
            data.secureTransportEnabled = false;
            data.planRouteNeedVip = false;
            data.allowLongPlanCount = 999;
            data.allowUseCountForNotVip = 999;
        } else {
            $done({});
        }

        outer.data = wasEncrypted
            ? AES.encryptCBC(JSON.stringify(data), KEY, IV)
            : data;
        $done({ body: JSON.stringify(outer) });
    }
} catch (e) {
    console.log("[jingdrive] passthrough, reason: " + e);
    $done({});
}
