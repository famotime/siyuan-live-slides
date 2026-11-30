import type { ISiYuanBlockNode } from "../types/slides-protocol"
import { ATTR_PAGE_LAYOUT } from "../types/slides-protocol"
import {
  cleanCardListItemMarkdown,
  extractImageUrl,
  isListItemNode,
} from "../utils/markdown-utils"
import {
  detectSuperBlockImageLayout,
  extractSuperBlockWidthRatios,
  getContentChildren,
  isHorizontalSuperBlock,
  isImageBlock,
  isSuperBlock,
} from "./superblock-detection"
import type { ISuperBlockImageLayout } from "./superblock-detection"

export {
  cleanCardListItemMarkdown,
  detectSuperBlockImageLayout,
  extractImageUrl,
  extractSuperBlockWidthRatios,
  getContentChildren,
  isHorizontalSuperBlock,
  isImageBlock,
  isListItemNode,
  isSuperBlock,
}
export type { ISuperBlockImageLayout }

export interface ITagChangeRecord {
  blockId: string
  layout: "image-left" | "image-right"
  previousLayout?: string
  ratio?: string
}

/**
 * 遍历扫描块树，为图文超级块中的图片自动标记或自适应更新 custom-slides-layout="image-left" / "image-right"
 */
export function scanAndTagSuperBlocks(
  blocks: ISiYuanBlockNode[],
  onTagChange?: (record: ITagChangeRecord) => void,
): ITagChangeRecord[] {
  const changes: ITagChangeRecord[] = []

  function walk(nodes: ISiYuanBlockNode[]) {
    for (const node of nodes) {
      const detected = detectSuperBlockImageLayout(node)
      if (detected) {
        const { imageNode, layout, ratio } = detected
        if (!imageNode.ial) {
          imageNode.ial = {}
        }

        const currentLayout = imageNode.ial[ATTR_PAGE_LAYOUT]
        const needLayoutUpdate = currentLayout !== layout

        if (needLayoutUpdate) {
          const record: ITagChangeRecord = {
            blockId: imageNode.id,
            layout,
            previousLayout: currentLayout,
            ratio,
          }
          imageNode.ial[ATTR_PAGE_LAYOUT] = layout
          changes.push(record)
          if (onTagChange) {
            onTagChange(record)
          }
        }
      }

      if (node.children && node.children.length > 0) {
        walk(node.children)
      }
    }
  }

  walk(blocks)
  return changes
}

import {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  scanAndTagListSuperBlocks,
} from "./list-column-scanner"
import type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  IListSuperBlockTagChange,
  IScanListSuperBlocksResult,
  ITrackedListSuperBlock,
} from "./list-column-scanner"

export {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  scanAndTagListSuperBlocks,
}
export type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  IListSuperBlockTagChange,
  IScanListSuperBlocksResult,
  ITrackedListSuperBlock,
}
