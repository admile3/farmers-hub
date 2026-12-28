import {collection,doc,runTransaction,serverTimestamp} from "firebase/firestore";
import {db} from "../firebase";
import {reviewStillCurrent} from "../lib/allergens.mjs";

// Commit recipe and pantry decisions together. Never overwrite a supplier
// change or another user's review made since this editor loaded.
export async function saveReviewedRecipe(uid,preserved,id,recipe,edits) {
  const recipes=collection(db,"users",uid,preserved?"preservedFoodsRecipes":"spiceRecipes");
  const ref=id?doc(recipes,id):doc(recipes);
  const refs=edits.map(edit=>{
    const spice=!preserved || edit.id.startsWith("spice:");
    const key=preserved?edit.id.slice(edit.id.indexOf(":")+1):edit.id;
    return doc(db,"users",uid,spice?"spiceIngredients":"preservedFoodsIngredients",key);
  });
  await runTransaction(db,async tx=>{
    const snapshots=await Promise.all(refs.map(r=>tx.get(r)));
    if(snapshots.some((snap,i)=>!reviewStillCurrent(snap.data(),edits[i]))) {
      throw Object.assign(new Error("Pantry changed. Reload and check the ingredient before saving."),{code:"pantry-changed"});
    }
    refs.forEach((r,i)=>tx.update(r,{allergens:edits[i].allergens,updatedAt:serverTimestamp()}));
    const data={...recipe,updatedAt:serverTimestamp()};
    if(id) tx.update(ref,data);
    else tx.set(ref,{...data,createdAt:serverTimestamp()});
  });
}
