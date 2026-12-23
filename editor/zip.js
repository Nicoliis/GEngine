/* A ZIP without compression, for browsers that cannot write into a folder. */
(() => {
  const TABLE = Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc32 = (bytes) => {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  };
  /* [size in bytes, value] pairs, little endian */
  const pack = (...fields) => {
    const out = new Uint8Array(fields.reduce((total, [size]) => total + size, 0));
    const view = new DataView(out.buffer);
    let at = 0;
    for (const [size, value] of fields) {
      if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true);
      at += size;
    }
    return out;
  };

  Editor.zip = (files) => {
    const encode = new TextEncoder();
    const parts = [], list = [];
    let offset = 0;
    for (const file of files) {
      const name = encode.encode(file.path), data = encode.encode(file.text);
      /* version, flags (UTF-8 names), method, time, date, crc, sizes, name and extra lengths */
      const shared = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
      const local = pack([4, 0x04034b50], ...shared);
      list.push(pack([4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), name);
      parts.push(local, name, data);
      offset += local.length + name.length + data.length;
    }
    const size = list.reduce((total, part) => total + part.length, 0);
    const end = pack([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]);
    return new Blob([...parts, ...list, end], { type: "application/zip" });
  };
})();
