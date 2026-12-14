import {parquetMetadataAsync,parquetReadObjects} from "hyparquet";
import {decompress} from "fzstd";
window.regionReader={parquetMetadataAsync,parquetReadObjects,compressors:{ZSTD:bytes=>decompress(bytes)}};
