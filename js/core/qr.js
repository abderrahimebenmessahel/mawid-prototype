/* ==========================================================================
   Minimal QR encoder (byte mode, ECC level M, versions 1–10).
   Hand-rolled so the demo needs no CDN. Output: boolean module matrix + SVG.
   Spec references: ISO/IEC 18004; structure follows the standard layout.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.Mawid = root.Mawid || {};
    root.Mawid.qr = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* Version → block structure for ECC M. */
  const BLOCKS_M = {
    1: [{ count: 1, data: 16, ecc: 10 }],
    2: [{ count: 1, data: 28, ecc: 16 }],
    3: [{ count: 1, data: 44, ecc: 26 }],
    4: [{ count: 2, data: 32, ecc: 18 }],
    5: [{ count: 2, data: 43, ecc: 24 }],
    6: [{ count: 4, data: 27, ecc: 16 }],
    7: [{ count: 4, data: 31, ecc: 18 }],
    8: [{ count: 2, data: 38, ecc: 22 }, { count: 2, data: 39, ecc: 22 }],
    9: [{ count: 3, data: 36, ecc: 22 }, { count: 2, data: 37, ecc: 22 }],
    10: [{ count: 4, data: 43, ecc: 26 }, { count: 1, data: 44, ecc: 26 }],
  };

  const ALIGNMENT = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  function remainderBits(version) {
    if (version === 1) return 0;
    if (version <= 6) return 7;
    return 0; /* 7–13 have no remainder bits */
  }

  /* --- GF(256) arithmetic -------------------------------------------------- */
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initTables() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMultiply(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < result.length; j++) {
        result[j] = gfMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMultiply(root, 2);
    }
    return result;
  }

  function rsRemainder(bytes, divisor) {
    const result = divisor.map(function () {
      return 0;
    });
    bytes.forEach(function (byte) {
      const factor = byte ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, index) {
        result[index] ^= gfMultiply(coef, factor);
      });
    });
    return result;
  }

  /* --- Bit buffer ---------------------------------------------------------- */
  function BitBuffer() {
    this.bits = [];
  }
  BitBuffer.prototype.append = function (value, length) {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  };
  BitBuffer.prototype.toBytes = function () {
    const out = [];
    for (let i = 0; i < this.bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | (this.bits[i + j] || 0);
      out.push(byte);
    }
    return out;
  };

  function utf8Bytes(text) {
    if (typeof TextEncoder !== "undefined") return Array.from(new TextEncoder().encode(text));
    return Array.from(unescape(encodeURIComponent(text))).map(function (ch) {
      return ch.charCodeAt(0);
    });
  }

  function dataCapacity(version) {
    return BLOCKS_M[version].reduce(function (sum, group) {
      return sum + group.count * group.data;
    }, 0);
  }

  function pickVersion(byteLength) {
    for (let version = 1; version <= 10; version++) {
      const countBits = version <= 9 ? 8 : 16;
      const capacityBits = dataCapacity(version) * 8;
      if (4 + countBits + byteLength * 8 <= capacityBits) return version;
    }
    throw new Error("QR payload too long for version 10/M");
  }

  /* --- Module matrix ------------------------------------------------------- */
  function makeMatrix(version) {
    const size = version * 4 + 17;
    const modules = [];
    const isFunction = [];
    for (let row = 0; row < size; row++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }
    return { size: size, modules: modules, isFunction: isFunction, version: version };
  }

  function setFunction(matrix, col, row, dark) {
    matrix.modules[row][col] = !!dark;
    matrix.isFunction[row][col] = true;
  }

  function drawFinder(matrix, col, row) {
    /* 7×7 finder + one-module separator: dist 3 is the border, dist <= 1 the core. */
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = col + dx;
        const y = row + dy;
        if (x < 0 || y < 0 || x >= matrix.size || y >= matrix.size) continue;
        const dist = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        setFunction(matrix, x, y, dist === 3 || dist <= 1);
      }
    }
  }

  function drawAlignment(matrix, centerCol, centerRow) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(matrix, centerCol + dx, centerRow + dy, dist !== 1);
      }
    }
  }

  function drawFunctionPatterns(matrix) {
    const size = matrix.size;
    const version = matrix.version;

    drawFinder(matrix, 0, 0);
    drawFinder(matrix, size - 7, 0);
    drawFinder(matrix, 0, size - 7);

    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      setFunction(matrix, 6, i, dark);
      setFunction(matrix, i, 6, dark);
    }

    const centers = ALIGNMENT[version];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const col = centers[j];
        const row = centers[i];
        const overlapsFinder =
          (col === 6 && row === 6) ||
          (col === 6 && row === size - 7) ||
          (col === size - 7 && row === 6);
        if (!overlapsFinder) drawAlignment(matrix, col, row);
      }
    }

    /* Reserve format areas; values are written once the mask is known. */
    drawFormatBits(matrix, 0);
    if (version >= 7) drawVersionBits(matrix);

    /* Dark module */
    setFunction(matrix, 8, size - 8, true);
  }

  function drawFormatBits(matrix, mask) {
    const size = matrix.size;
    const data = (0 << 3) | mask; /* ECC level M = 0b00 */
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const bit = function (index) {
      return (bits >>> index) & 1;
    };

    for (let i = 0; i <= 5; i++) setFunction(matrix, 8, i, bit(i));
    setFunction(matrix, 8, 7, bit(6));
    setFunction(matrix, 8, 8, bit(7));
    setFunction(matrix, 7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFunction(matrix, 14 - i, 8, bit(i));

    for (let i = 0; i < 8; i++) setFunction(matrix, size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFunction(matrix, 8, size - 15 + i, bit(i));
    setFunction(matrix, 8, size - 8, true);
  }

  function drawVersionBits(matrix) {
    const version = matrix.version;
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = matrix.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunction(matrix, a, b, bit);
      setFunction(matrix, b, a, bit);
    }
  }

  /* --- Data ----------------------------------------------------------------- */
  function buildCodewords(bytes, version) {
    const buffer = new BitBuffer();
    buffer.append(4, 4); /* byte mode */
    buffer.append(bytes.length, version <= 9 ? 8 : 16);
    bytes.forEach(function (byte) {
      buffer.append(byte, 8);
    });

    const capacity = dataCapacity(version) * 8;
    const terminator = Math.min(4, capacity - buffer.bits.length);
    buffer.append(0, terminator);
    while (buffer.bits.length % 8 !== 0) buffer.bits.push(0);
    const data = buffer.toBytes();
    let pad = 0xec;
    while (data.length < capacity / 8) {
      data.push(pad);
      pad = pad === 0xec ? 0x11 : 0xec;
    }

    const groups = BLOCKS_M[version];
    const dataBlocks = [];
    const eccBlocks = [];
    let offset = 0;
    groups.forEach(function (group) {
      for (let i = 0; i < group.count; i++) {
        const block = data.slice(offset, offset + group.data);
        offset += group.data;
        dataBlocks.push(block);
        eccBlocks.push(rsRemainder(block, rsDivisor(group.ecc)));
      }
    });

    const result = [];
    const maxData = Math.max.apply(
      null,
      dataBlocks.map(function (block) {
        return block.length;
      })
    );
    for (let i = 0; i < maxData; i++) {
      dataBlocks.forEach(function (block) {
        if (i < block.length) result.push(block[i]);
      });
    }
    const eccLength = eccBlocks[0].length;
    for (let i = 0; i < eccLength; i++) {
      eccBlocks.forEach(function (block) {
        result.push(block[i]);
      });
    }
    return result;
  }

  function placeData(matrix, codewords) {
    const size = matrix.size;
    let bitIndex = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!matrix.isFunction[y][x] && bitIndex < totalBits) {
            const byte = codewords[bitIndex >>> 3];
            matrix.modules[y][x] = ((byte >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
          }
        }
      }
    }
  }

  /* --- Masking -------------------------------------------------------------- */
  function maskBit(mask, col, row) {
    switch (mask) {
      case 0:
        return (col + row) % 2 === 0;
      case 1:
        return row % 2 === 0;
      case 2:
        return col % 3 === 0;
      case 3:
        return (col + row) % 3 === 0;
      case 4:
        return (Math.floor(col / 3) + Math.floor(row / 2)) % 2 === 0;
      case 5:
        return ((col * row) % 2) + ((col * row) % 3) === 0;
      case 6:
        return (((col * row) % 2) + ((col * row) % 3)) % 2 === 0;
      case 7:
        return (((col + row) % 2) + ((col * row) % 3)) % 2 === 0;
      default:
        return false;
    }
  }

  function applyMask(matrix, mask) {
    for (let row = 0; row < matrix.size; row++) {
      for (let col = 0; col < matrix.size; col++) {
        if (!matrix.isFunction[row][col] && maskBit(mask, col, row)) {
          matrix.modules[row][col] = !matrix.modules[row][col];
        }
      }
    }
  }

  function penalty(matrix) {
    const size = matrix.size;
    const modules = matrix.modules;
    let score = 0;

    for (let row = 0; row < size; row++) {
      let runColor = modules[row][0];
      let run = 1;
      for (let col = 1; col < size; col++) {
        if (modules[row][col] === runColor) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          runColor = modules[row][col];
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }

    for (let col = 0; col < size; col++) {
      let runColor = modules[0][col];
      let run = 1;
      for (let row = 1; row < size; row++) {
        if (modules[row][col] === runColor) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          runColor = modules[row][col];
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }

    for (let row = 0; row < size - 1; row++) {
      for (let col = 0; col < size - 1; col++) {
        const color = modules[row][col];
        if (
          modules[row][col + 1] === color &&
          modules[row + 1][col] === color &&
          modules[row + 1][col + 1] === color
        ) {
          score += 3;
        }
      }
    }

    const patternA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const patternB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];

    function scanLine(getter) {
      for (let i = 0; i <= size - 11; i++) {
        let a = true;
        let b = true;
        for (let j = 0; j < 11; j++) {
          const value = getter(i + j) ? 1 : 0;
          if (value !== patternA[j]) a = false;
          if (value !== patternB[j]) b = false;
        }
        if (a || b) score += 40;
      }
    }

    for (let row = 0; row < size; row++) {
      scanLine(function (col) {
        return modules[row][col];
      });
    }
    for (let col = 0; col < size; col++) {
      scanLine(function (row) {
        return modules[row][col];
      });
    }

    let dark = 0;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (modules[row][col]) dark++;
      }
    }
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    score += k * 10;

    return score;
  }

  /* --- Public API ----------------------------------------------------------- */
  function encode(text) {
    const bytes = utf8Bytes(String(text));
    const version = pickVersion(bytes.length);
    const matrix = makeMatrix(version);
    drawFunctionPatterns(matrix);
    const codewords = buildCodewords(bytes, version);
    placeData(matrix, codewords);

    let bestMask = 0;
    let bestScore = Infinity;
    let bestMatrix = null;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = {
        size: matrix.size,
        version: version,
        modules: matrix.modules.map(function (row) {
          return row.slice();
        }),
        isFunction: matrix.isFunction,
      };
      applyMask(candidate, mask);
      drawFormatBits(candidate, mask);
      const score = penalty(candidate);
      if (score < bestScore) {
        bestScore = score;
        bestMask = mask;
        bestMatrix = candidate;
      }
    }

    return {
      size: bestMatrix.size,
      version: version,
      mask: bestMask,
      modules: bestMatrix.modules,
      text: String(text),
    };
  }

  /**
   * SVG string, drawn as one path of dark modules.
   * quiet: quiet-zone modules (4 minimum by spec).
   */
  function toSVG(qr, options) {
    const settings = Object.assign({ quiet: 4, moduleSize: 4, dark: "#0e1f1b", light: "#ffffff" }, options || {});
    const quiet = settings.quiet;
    const dim = qr.size + quiet * 2;
    const path = [];
    for (let row = 0; row < qr.size; row++) {
      for (let col = 0; col < qr.size; col++) {
        if (qr.modules[row][col]) {
          path.push("M" + (col + quiet) + " " + (row + quiet) + "h1v1h-1z");
        }
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      dim +
      " " +
      dim +
      '" width="' +
      dim * settings.moduleSize +
      '" height="' +
      dim * settings.moduleSize +
      '" shape-rendering="crispEdges" role="img">' +
      '<rect width="100%" height="100%" fill="' +
      settings.light +
      '"/>' +
      '<path d="' +
      path.join("") +
      '" fill="' +
      settings.dark +
      '"/>' +
      "</svg>"
    );
  }

  return { encode: encode, toSVG: toSVG };
});
