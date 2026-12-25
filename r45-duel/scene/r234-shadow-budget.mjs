/**
 * Keep shadow casting on render-bound character silhouettes and meaningful
 * large rigid parts; tiny ornaments/accessories still receive shadows but do
 * not enter the shadow-map caster list. Geometry is inspected once at load.
 */
export const R234_SHADOW_MIN_RADIUS = 0.28;
export function characterMeshCastsShadow(mesh,minRadius=R234_SHADOW_MIN_RADIUS){
 if(!mesh?.isMesh)return false;
 if(mesh.isSkinnedMesh)return true;
 const geometry=mesh.geometry;
 if(!geometry)return false;
 if(!geometry.boundingSphere)geometry.computeBoundingSphere?.();
 const radius=geometry.boundingSphere?.radius;
 return Number.isFinite(radius)&&radius>=minRadius;
}
