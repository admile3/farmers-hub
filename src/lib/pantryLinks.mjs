// Resolve saved names at read time. Never reconnect an orphan by name alone.
export function linkedRecipes(recipes,pantry) {
  const names=new Map(pantry.map(item=>[item.optionId || item.id,item.name]));
  function refresh(row) {
    const kitchen="ingredientId" in row;
    const id=kitchen?row.ingredientId:row.pantryItemId;
    const field=kitchen?"ingredientName":"name";
    const name=id && names.get(id);
    return name && name!==row[field] ? {...row,[field]:name} : row;
  }
  return recipes.map(recipe=>{
    const next={...recipe};
    for(const field of ["ingredients","flourTypes","otherIngredients"]) {
      if(recipe[field]) next[field]=recipe[field].map(refresh);
    }
    if(recipe.steps) next.steps=recipe.steps.map(step=>step.rows?{...step,rows:step.rows.map(refresh)}:step);
    return next;
  });
}

export function reconnectBaking(recipe,location,item) {
  const replace=(row,index)=>{
    if(index!==location.index) return row;
    // A conversion belongs to the old ingredient. Keep grams or the unconverted count.
    const measure=row.measure?.amount!=null ? {...row.measure,factors:{}} : null;
    return {...row,measure,name:item.name,pantryItemId:item.id};
  };
  if(location.field==="steps") {
    return {...recipe,steps:recipe.steps.map((step,i)=>i===location.step?
      {...step,rows:step.rows.map(replace)}:step)};
  }
  return {...recipe,[location.field]:recipe[location.field].map(replace)};
}
