import { Environment, Lightformer } from "@react-three/drei";

const Lights = ({ desert }: { desert: boolean }) => (
  <>
    <directionalLight
      castShadow
      color={desert ? "#ffd1a0" : "#fff1dd"}
      position={desert ? [8, 4.8, 5] : [5, 9, 5]}
      intensity={desert ? 2.58 : 3.05}
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={1}
      shadow-camera-far={desert ? 31 : 23}
      shadow-camera-top={desert ? 11 : 8}
      shadow-camera-right={desert ? 11 : 8}
      shadow-camera-bottom={desert ? -11 : -8}
      shadow-camera-left={desert ? -11 : -8}
      shadow-normalBias={0.026}
    />
    {desert && <directionalLight color="#ebaa89" position={[-5, 3, -9]} intensity={0.69} />}
    <hemisphereLight args={desert ? ["#cbbba8", "#614437", 1.04] : ["#fff5ea", "#ac917c", 1.55]} />
    <Environment key={String(desert)} frames={1} resolution={64} environmentIntensity={desert ? 0.40 : 0.34}>
      <Lightformer position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color={desert ? "#ffd291" : "#ffe8c8"} intensity={1.15} />
      <Lightformer position={[7, 3, 5]} rotation={[0, Math.PI / 5, 0]} scale={[4, 7, 1]} color={desert ? "#f8d4a9" : "#f8fafb"} intensity={1.55} />
      <Lightformer position={[-5, 2, -4]} rotation={[0, Math.PI, 0]} scale={[5, 4, 1]} color="#c6d9e5" intensity={0.7} />
    </Environment>
  </>
);

export default Lights;
