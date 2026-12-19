import { Environment, Lightformer } from "@react-three/drei";

const Lights = () => (
  <>
    <directionalLight
      castShadow
      color="#fff1dd"
      position={[5, 9, 5]}
      intensity={3.05}
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={1}
      shadow-camera-far={23}
      shadow-camera-top={8}
      shadow-camera-right={8}
      shadow-camera-bottom={-8}
      shadow-camera-left={-8}
      shadow-normalBias={0.025}
    />
    <hemisphereLight args={["#fff5ea", "#ac917c", 1.55]} />
    <Environment frames={1} resolution={64} environmentIntensity={0.34}>
      <Lightformer position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color="#ffe8c8" intensity={1.15} />
      <Lightformer position={[7, 3, 5]} rotation={[0, Math.PI / 5, 0]} scale={[4, 7, 1]} color="#f8fafb" intensity={1.55} />
      <Lightformer position={[-5, 2, -4]} rotation={[0, Math.PI, 0]} scale={[5, 4, 1]} color="#c6d9e5" intensity={0.7} />
    </Environment>
  </>
);

export default Lights;
