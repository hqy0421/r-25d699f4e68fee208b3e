import { readableProof } from './exposure.mjs';

export const budget = Object.freeze({
  transfer: 16000,
  longest: 1300,
  frameArea: 0.8,
  stableFrames: 2,
});

export function checkRead(run, now) {
  const read = readableProof(run, now);
  return { pass: read.ready, label: read.reason };
}

export function checkDelivery(cost) {
  const bytesPass = cost.bytes <= budget.transfer;
  const maxPass = cost.longest <= budget.longest;
  return {
    pass: bytesPass && maxPass,
    bytesPass,
    maxPass,
    label: bytesPass && maxPass ? '图版传输符合预算' : '建议按即时图版重跑',
  };
}

export function checkCapture(frame) {
  if (!frame) return { pass: false, label: '暂无画面样本' };
  if (frame.frames < budget.stableFrames) return { pass: false, label: '再等待画面稳定' };
  if (frame.area < budget.frameArea) return { pass: false, label: '先使正文完整入窗' };
  return { pass: true, label: '画面可取样' };
}

export function rerunAdvice(left, right, compare) {
  if (!left || !right) return null;
  if (compare.different.length) {
    return { label: '复跑右列条件', preferred: right.id };
  }
  return {
    label: '按当前设置再跑',
    preferred: compare.delta < 0 ? right.id : left.id,
  };
}

