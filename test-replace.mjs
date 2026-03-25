import fs from 'fs';
let content = fs.readFileSync('app/page.tsx', 'utf-8');
const pattern = /if\s*\(targetModel\)\s*\{\s*const model = targetModel.*?if\s*\(enableDebugLogging\)\s*\{\s*console\.log\(\s*\`Target model bounds: min\.y=\$\{targetMin\.y\}, max\.y=\$\{targetMax\.y\}\`\s*\)\s*\}\s*\}/s;
const replacement = `if (targetModel) {
          const powerSlot = targetModel.rootNode.getChildren().find(node => node.name === 'powerSlot') as TransformNode | undefined;
          
          if (powerSlot) {
            powerSlot.computeWorldMatrix(true);
            instanceRoot.position.copyFrom(powerSlot.getAbsolutePosition());
            instanceRoot.rotationQuaternion = powerSlot.absoluteRotationQuaternion?.clone() || null;
            
            // Recompute world matrices
            instanceRoot.computeWorldMatrix(true);
            clonedMeshes.forEach(m => {
              m.computeWorldMatrix(true);
              if ('refreshBoundingInfo' in m) {
                ;(m asimport fs from 'fs';
let contenlySkeleton: false, applconst pattern = /if\s*\(targetModel\)\s*\{\s*const mod  const replacement = `if (targetModel) {
          const powerSlot = targetModel.rootNode.getChildren().find(node => node.name === 'powerSlot') as TransformNode | undefined;
          
          if (powerSlot) {
        al          const powerSlot = targetModet           
          if (powerSlot) {
            powerSlot.computeWorldMatrix(true);
            instanceRoot.position.coposition);
                       powerSlot.com+=            instanceRoot.position.copyFrom(pow              instanceRoot.rotationQuaternion = powerSlot.absoluteRotationQuas.            
            // Recompute world matrices
            instanceRoot.computeWorldMatrix(tr.w           c(            instanceRoot.computeWorlern,            clonedMeshes.forEach(m => {
         ll              m.computeWorldMatrix(truno      d!");
}
